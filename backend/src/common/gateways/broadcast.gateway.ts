import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
export class BroadcastGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private connectedClients = new Map<string, { role: string; userId?: number }>();

  handleConnection(client: Socket) {
    const role = client.handshake.query.role as string;
    const userId = client.handshake.query.userId
      ? parseInt(client.handshake.query.userId as string)
      : undefined;
    this.connectedClients.set(client.id, { role, userId });
    console.log(`Client connected: ${client.id} (role: ${role || 'unknown'})`);
  }

  handleDisconnect(client: Socket) {
    this.connectedClients.delete(client.id);
    console.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('register')
  handleRegister(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { role: string; userId?: number },
  ) {
    this.connectedClients.set(client.id, data);
    client.join(`role:${data.role}`);
    if (data.userId) {
      client.join(`user:${data.userId}`);
    }
    return { event: 'registered', data: { role: data.role } };
  }

  broadcastUserChange(action: 'created' | 'updated' | 'deleted', user: any) {
    this.server.emit('users:change', { action, data: user });
  }

  broadcastTaskChange(action: 'created' | 'updated' | 'deleted', task: any) {
    this.server.emit('tasks:change', { action, data: task });
  }

  broadcastCropChange(action: 'created' | 'updated' | 'deleted', crop: any) {
    this.server.emit('crops:change', { action, data: crop });
  }

  broadcastResourceChange(action: 'created' | 'updated' | 'deleted', resource: any) {
    this.server.emit('resources:change', { action, data: resource });
  }

  broadcastIssueChange(action: 'created' | 'updated' | 'deleted', issue: any) {
    this.server.emit('issues:change', { action, data: issue });
  }

  broadcastAttendanceChange(action: 'checkIn' | 'checkOut', record: any) {
    this.server.emit('attendance:change', { action, data: record });
  }

  notifyUser(userId: number, event: string, data: any) {
    this.server.to(`user:${userId}`).emit(event, data);
  }

  notifyRole(role: string, event: string, data: any) {
    this.server.to(`role:${role}`).emit(event, data);
  }
}