import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { MessagesRepository } from "./messages.repository";
import { CreateMessageDto } from "./dto/create-message.dto";
import { UpdateMessageDto } from "./dto/update-message.dto";
import { Message } from "./entities/message.entity";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { inMemoryStore } from "../common/data-store";

@Injectable()
export class MessagesService {
  constructor(
    private readonly messagesRepository: MessagesRepository,
    private readonly broadcastGateway: BroadcastGateway,
  ) {}

  private validateChatAccess(user1Id: number, user2Id: number): void {
    const users = inMemoryStore.users || [];
    const user1 = users.find((u: any) => Number(u.id) === Number(user1Id));
    const user2 = users.find((u: any) => Number(u.id) === Number(user2Id));

    if (!user1 || !user2) {
      // Allow fallback if users not in memory store yet (e.g. system bot)
      return;
    }

    const isSup1 = user1.role === "Supervisor";
    const isSup2 = user2.role === "Supervisor";
    const isFarmer1 = user1.role === "Farmer";
    const isFarmer2 = user2.role === "Farmer";

    // If conversation is between Supervisor and Farmer, verify ACTIVE ACCEPTED supervision AND payment
    if ((isSup1 && isFarmer2) || (isSup2 && isFarmer1)) {
      const supervisorId = isSup1 ? user1.id : user2.id;
      const farmerId = isFarmer1 ? user1.id : user2.id;
      const farmerUser = isFarmer1 ? user1 : user2;

      const activeSupervision = (inMemoryStore.supervisions || []).find(
        (s: any) =>
          Number(s.supervisorId) === Number(supervisorId) &&
          Number(s.farmerId) === Number(farmerId) &&
          s.status === "accepted",
      );

      if (!activeSupervision) {
        throw new ForbiddenException(
          "Chat is only permitted between actively assigned supervisors and farmers with an accepted plan.",
        );
      }

      if (farmerUser.paymentStatus !== "paid") {
        throw new ForbiddenException(
          "Your supervisor has accepted your request. Please complete the payment to unlock Chat with Supervisor.",
        );
      }
    }
  }

  findAll(): Message[] {
    return this.messagesRepository.findAll();
  }

  findById(id: number): Message | undefined {
    return this.messagesRepository.findById(id);
  }

  findByUsers(user1Id: number, user2Id: number): Message[] {
    this.validateChatAccess(user1Id, user2Id);
    return this.messagesRepository.findByUsers(user1Id, user2Id);
  }

  findByReceiverId(receiverId: number): Message[] {
    return this.messagesRepository.findByReceiverId(receiverId);
  }

  create(createMessageDto: CreateMessageDto): Message {
    this.validateChatAccess(
      createMessageDto.senderId,
      createMessageDto.receiverId,
    );
    const message = this.messagesRepository.create(createMessageDto);
    this.broadcastGateway.broadcastMessage("created", message);
    return message;
  }

  update(id: number, updateMessageDto: UpdateMessageDto): Message | undefined {
    return this.messagesRepository.update(id, updateMessageDto);
  }

  markAsRead(id: number): Message | undefined {
    return this.messagesRepository.markAsRead(id);
  }

  markAllAsRead(user1Id: number, user2Id: number): void {
    this.messagesRepository.markAllAsRead(user1Id, user2Id);
  }

  delete(id: number): boolean {
    return this.messagesRepository.delete(id);
  }

  getConversation(user1Id: number, user2Id: number): Message[] {
    this.validateChatAccess(user1Id, user2Id);
    return this.messagesRepository.findByUsers(user1Id, user2Id);
  }

  getSupervisorConversations(supervisorId: number) {
    const supervisions = (inMemoryStore.supervisions || []).filter(
      (s: any) =>
        Number(s.supervisorId) === Number(supervisorId) &&
        s.status === "accepted",
    );

    const allMessages = inMemoryStore.messages || [];

    return supervisions.map((sup: any) => {
      const farmer =
        (inMemoryStore.users || []).find(
          (u: any) => Number(u.id) === Number(sup.farmerId),
        ) || {};
      const conversationMsgs = allMessages
        .filter(
          (m: any) =>
            (Number(m.senderId) === Number(supervisorId) &&
              Number(m.receiverId) === Number(sup.farmerId)) ||
            (Number(m.senderId) === Number(sup.farmerId) &&
              Number(m.receiverId) === Number(supervisorId)),
        )
        .sort(
          (a: any, b: any) =>
            new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
        );

      const lastMsg =
        conversationMsgs.length > 0
          ? conversationMsgs[conversationMsgs.length - 1]
          : null;
      const unreadCount = conversationMsgs.filter(
        (m: any) => Number(m.senderId) === Number(sup.farmerId) && !m.isRead,
      ).length;

      return {
        farmerId: sup.farmerId,
        farmerName: sup.farmerName || farmer.name || `Farmer #${sup.farmerId}`,
        farmerEmail: sup.farmerEmail || farmer.email,
        farmerPhone: sup.farmerPhone || farmer.phone,
        farmerLocation:
          sup.farmerLocation || farmer.district || farmer.location,
        planId: sup.planId,
        planTitle: sup.planSnapshot?.title || "Supervision Plan",
        planPrice: sup.planSnapshot?.price || 0,
        planDuration: sup.planSnapshot?.duration || "3 Months",
        assignedDate: sup.startDate || sup.createdAt,
        lastMessage: lastMsg
          ? {
              id: lastMsg.id,
              content: lastMsg.content,
              timestamp: lastMsg.timestamp,
              isYou: Number(lastMsg.senderId) === Number(supervisorId),
              isRead: lastMsg.isRead,
            }
          : null,
        unreadCount,
      };
    });
  }

  getFarmerSupervisorChat(farmerId: number) {
    const activeSupervision = (inMemoryStore.supervisions || []).find(
      (s: any) =>
        Number(s.farmerId) === Number(farmerId) && s.status === "accepted",
    );

    if (!activeSupervision) {
      return {
        hasActiveSupervisor: false,
        paymentRequired: false,
        message: "No active supervisor assigned.",
      };
    }

    const farmer = (inMemoryStore.users || []).find(
      (u: any) => Number(u.id) === Number(farmerId),
    );

    if (farmer?.paymentStatus !== "paid") {
      return {
        hasActiveSupervisor: false,
        paymentRequired: true,
        supervisorId: activeSupervision.supervisorId,
        supervisorName: activeSupervision.supervisorName || "Supervisor",
        planTitle: activeSupervision.planSnapshot?.title || "Supervision Plan",
        message:
          "Your supervisor has accepted your request. Please complete the payment to unlock Chat with Supervisor.",
      };
    }

    const supervisor =
      (inMemoryStore.users || []).find(
        (u: any) => Number(u.id) === Number(activeSupervision.supervisorId),
      ) || {};

    const allMessages = inMemoryStore.messages || [];
    const conversationMsgs = allMessages
      .filter(
        (m: any) =>
          (Number(m.senderId) === Number(activeSupervision.supervisorId) &&
            Number(m.receiverId) === Number(farmerId)) ||
          (Number(m.senderId) === Number(farmerId) &&
            Number(m.receiverId) === Number(activeSupervision.supervisorId)),
      )
      .sort(
        (a: any, b: any) =>
          new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
      );

    const lastMsg =
      conversationMsgs.length > 0
        ? conversationMsgs[conversationMsgs.length - 1]
        : null;
    const unreadCount = conversationMsgs.filter(
      (m: any) =>
        Number(m.senderId) === Number(activeSupervision.supervisorId) &&
        !m.isRead,
    ).length;

    return {
      hasActiveSupervisor: true,
      paymentRequired: false,
      supervisorId: activeSupervision.supervisorId,
      supervisorName:
        activeSupervision.supervisorName || supervisor.name || "Supervisor",
      supervisorEmail: activeSupervision.supervisorEmail || supervisor.email,
      supervisorPhone: activeSupervision.supervisorPhone || supervisor.phone,
      planId: activeSupervision.planId,
      planTitle: activeSupervision.planSnapshot?.title || "Supervision Plan",
      startDate: activeSupervision.startDate,
      lastMessage: lastMsg
        ? {
            id: lastMsg.id,
            content: lastMsg.content,
            timestamp: lastMsg.timestamp,
            isYou: Number(lastMsg.senderId) === Number(farmerId),
            isRead: lastMsg.isRead,
          }
        : null,
      unreadCount,
    };
  }
}
