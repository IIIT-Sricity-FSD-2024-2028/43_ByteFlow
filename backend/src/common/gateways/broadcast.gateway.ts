import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from "@nestjs/websockets";
import { Server, Socket } from "socket.io";
import * as jwt from "jsonwebtoken";
import { SessionService } from "../sessions/session.service";
import { tokenUserId } from "../../auth/session-version";

type SocketIdentity = { userId?: number; role?: string };

/**
 * Resolve the socket's identity from the signed JWT it connects with.
 * The handshake query/`register` payload is client-controlled and must never
 * decide which user room a socket joins — otherwise any client could join
 * `user:<id>` and receive another account's messages/notifications.
 */
function tokenFromSocket(client: Socket): any {
  const token =
    (client.handshake.auth as any)?.token ||
    (client.handshake.query?.token as string) ||
    undefined;
  if (!token || typeof token !== "string") return null;
  try {
    return jwt.verify(token, process.env.JWT_SECRET as string);
  } catch {
    return null;
  }
}

@WebSocketGateway({
  cors: {
    origin: "*",
  },
})
export class BroadcastGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private connectedClients = new Map<
    string,
    { role: string; userId?: number }
  >();

  constructor(private readonly sessions: SessionService) {}

  handleConnection(client: Socket) {
    // Only a signed and still-current token decides identity; the query string is ignored.
    const payload = tokenFromSocket(client);
    const userId = tokenUserId(payload?.sub) ?? undefined;
    (client.data as any).userId = userId; // known at once, so endSessions() can find it
    (client.data as any).auth = this.verifyIdentity(client, payload, userId);
  }

  private async verifyIdentity(
    client: Socket,
    payload: any,
    userId?: number,
  ): Promise<SocketIdentity> {
    if (!payload || !userId || !payload.role) return {};
    const current = await this.sessions.isCurrent(payload).catch(() => false);
    if (!current || !client.connected) {
      client.disconnect(true);
      return {};
    }
    const role = String(payload.role);
    this.connectedClients.set(client.id, { role, userId });
    this.server.emit("presence:online", { role, userId });
    console.log(`Client connected: ${client.id} (role: ${role})`);
    return { userId, role };
  }

  /** Close every live socket of this account (after a password change or reset). */
  endSessions(userId: number) {
    this.server?.sockets?.sockets?.forEach((client) => {
      if ((client.data as any)?.userId === Number(userId)) client.disconnect(true);
    });
  }

  handleDisconnect(client: Socket) {
    const info = this.connectedClients.get(client.id);
    this.connectedClients.delete(client.id);
    if (info?.userId !== undefined) {
      this.server.emit("presence:offline", {
        role: info.role,
        userId: info.userId,
      });
    }
    console.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage("register")
  async handleRegister(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { role: string; userId?: number },
  ) {
    const auth: SocketIdentity = (await (client.data as any).auth) || {};
    const userId = auth.userId;
    const role = auth.role || "";
    if (!userId || !role || !client.connected) {
      // Unauthenticated socket: join nothing, so no user/role room leaks data.
      this.connectedClients.set(client.id, { role: "", userId: undefined });
      return { event: "registered", data: { role: "", authenticated: false } };
    }
    this.connectedClients.set(client.id, { role, userId });
    client.join(`role:${role}`);
    client.join(`user:${userId}`);
    this.server.emit("presence:online", { role, userId });
    return { event: "registered", data: { role, authenticated: true } };
  }

  getOnlineUsers(): { role: string; userId: number }[] {
    const seen = new Set<number>();
    const users: { role: string; userId: number }[] = [];
    this.connectedClients.forEach(({ role, userId }) => {
      if (userId !== undefined && !seen.has(userId)) {
        seen.add(userId);
        users.push({ role, userId });
      }
    });
    return users;
  }

  broadcastUserChange(action: "created" | "updated" | "deleted", user: any) {
    if (user?.id) {
      this.notifyUser(user.id, "users:change", { action, data: user });
    } else {
      this.server.emit("users:change", { action, data: user });
    }
    this.server
      .to("role:Supervisor")
      .emit("users:change", { action, data: user });
    this.server.to("role:Admin").emit("users:change", { action, data: user });
  }

  broadcastTaskChange(action: "created" | "updated" | "deleted", task: any) {
    if (task?.createdBy) {
      this.notifyUser(task.createdBy, "tasks:change", { action, data: task });
    }
    const workerIds = new Set<number>(
      [
        ...(Array.isArray(task?.assignedWorkers) ? task.assignedWorkers : []),
        ...(Array.isArray(task?.previousAssignedWorkers)
          ? task.previousAssignedWorkers
          : []),
      ]
        .map(Number)
        .filter((workerId) => Number.isFinite(workerId) && workerId > 0),
    );
    workerIds.forEach((workerId) => {
      this.server
        .to(`user:${workerId}`)
        .emit("tasks:change", { action, data: task });
    });
    this.server.to("role:Farmer").emit("tasks:change", { action, data: task });
    this.server
      .to("role:Supervisor")
      .emit("tasks:change", { action, data: task });
  }

  broadcastCropChange(action: "created" | "updated" | "deleted", crop: any) {
    if (crop?.createdBy) {
      this.notifyUser(crop.createdBy, "crops:change", { action, data: crop });
    }
    this.server.to("role:Farmer").emit("crops:change", { action, data: crop });
    this.server
      .to("role:Supervisor")
      .emit("crops:change", { action, data: crop });
  }

  broadcastResourceChange(
    action: "created" | "updated" | "deleted",
    resource: any,
  ) {
    if (resource?.createdBy) {
      this.notifyUser(resource.createdBy, "resources:change", {
        action,
        data: resource,
      });
    }
    this.server
      .to("role:Farmer")
      .emit("resources:change", { action, data: resource });
    this.server
      .to("role:Supervisor")
      .emit("resources:change", { action, data: resource });
    this.server
      .to("role:Worker")
      .emit("resources:change", { action, data: resource });
  }

  broadcastIssueChange(action: "created" | "updated" | "deleted", issue: any) {
    if (issue?.reporterId) {
      this.notifyUser(issue.reporterId, "issues:change", {
        action,
        data: issue,
      });
    }
    if (issue?.assignedTo) {
      this.server
        .to(`user:${issue.assignedTo}`)
        .emit("issues:change", { action, data: issue });
    }
    this.server
      .to("role:Farmer")
      .emit("issues:change", { action, data: issue });
    this.server
      .to("role:Supervisor")
      .emit("issues:change", { action, data: issue });
  }

  broadcastAttendanceChange(
    action: "checkIn" | "checkOut" | "approve" | "reject",
    record: any,
  ) {
    if (record?.userId) {
      this.notifyUser(record.userId, "attendance:change", {
        action,
        data: record,
      });
      this.server
        .to(`user:${record.userId}`)
        .emit("attendance:change", { action, data: record });

      // When approval happens, notify the worker with specific events
      if (action === "approve") {
        if (record.status === "present") {
          this.server
            .to(`user:${record.userId}`)
            .emit("checkin:approved", { data: record });
        } else if (record.status === "approved") {
          this.server
            .to(`user:${record.userId}`)
            .emit("checkout:approved", { data: record });
        }
      }
    }
    this.server
      .to("role:Farmer")
      .emit("attendance:change", { action, data: record });
    this.server
      .to("role:Supervisor")
      .emit("attendance:change", { action, data: record });
  }

  notifyUser(userId: number, event: string, data: any) {
    this.server.to(`user:${userId}`).emit(event, data);
  }

  notifyRole(role: string, event: string, data: any) {
    this.server.to(`role:${role}`).emit(event, data);
  }

  broadcastSupervisionChange(
    action: "created" | "updated" | "deleted",
    supervision: any,
  ) {
    if (supervision?.farmerId) {
      this.notifyUser(supervision.farmerId, "supervisions:change", {
        action,
        data: supervision,
      });
    }
    if (supervision?.supervisorId) {
      this.notifyUser(supervision.supervisorId, "supervisions:change", {
        action,
        data: supervision,
      });
    }
    this.server
      .to("role:Supervisor")
      .emit("supervisions:change", { action, data: supervision });
    this.server
      .to("role:Farmer")
      .emit("supervisions:change", { action, data: supervision });
    this.server
      .to("role:Admin")
      .emit("supervisions:change", { action, data: supervision });
  }

  broadcastPaymentChange(
    action: "created" | "updated" | "confirmed",
    payment: any,
  ) {
    if (payment?.farmerId) {
      this.notifyUser(payment.farmerId, "payments:change", {
        action,
        data: payment,
      });
      this.notifyUser(payment.farmerId, "supervisions:change", {
        action: "updated",
        data: payment,
      });
    }
    if (payment?.supervisorId) {
      this.notifyUser(payment.supervisorId, "payments:change", {
        action,
        data: payment,
      });
    }
    this.server
      .to("role:Farmer")
      .emit("payments:change", { action, data: payment });
    this.server
      .to("role:Supervisor")
      .emit("payments:change", { action, data: payment });
    this.server
      .to("role:Admin")
      .emit("payments:change", { action, data: payment });
  }

  broadcastMessage(action: "created" | "updated" | "deleted", message: any) {
    if (message?.receiverId) {
      this.notifyUser(message.receiverId, "messages:change", {
        action,
        data: message,
      });
    }
    if (message?.senderId) {
      this.notifyUser(message.senderId, "messages:change", {
        action,
        data: message,
      });
    }
  }

  broadcastWorkerFarmerRequestChange(
    action: "created" | "updated" | "deleted",
    request: any,
  ) {
    if (request?.workerId) {
      this.notifyUser(request.workerId, "workerFarmerRequests:change", {
        action,
        data: request,
      });
    }
    if (request?.farmerId) {
      this.notifyUser(request.farmerId, "workerFarmerRequests:change", {
        action,
        data: request,
      });
    }
    this.server
      .to("role:Worker")
      .emit("workerFarmerRequests:change", { action, data: request });
    this.server
      .to("role:Farmer")
      .emit("workerFarmerRequests:change", { action, data: request });
  }

  broadcastAuditLogChange(action: "created", log: any) {
    this.server
      .to("role:Superuser")
      .emit("audit:change", { action, data: log });
    this.server.to("role:Admin").emit("audit:change", { action, data: log });
  }
}
