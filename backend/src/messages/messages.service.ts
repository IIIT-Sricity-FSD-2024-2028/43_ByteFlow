import {
  Injectable,
  ForbiddenException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";
import { MessagesRepository } from "./messages.repository";
import { CreateMessageDto } from "./dto/create-message.dto";
import { UpdateMessageDto } from "./dto/update-message.dto";
import { Message } from "./entities/message.entity";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { User } from "../users/entities/user.entity";
import { Supervision } from "../supervisions/entities/supervision.entity";

@Injectable()
export class MessagesService {
  constructor(
    private readonly messagesRepository: MessagesRepository,
    private readonly broadcastGateway: BroadcastGateway,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(Supervision)
    private readonly supervisions: Repository<Supervision>,
  ) {}

  private async validateChatAccess(
    user1Id: number,
    user2Id: number,
  ): Promise<void> {
    const user1 = await this.users.findOne({ where: { id: user1Id } });
    const user2 = await this.users.findOne({ where: { id: user2Id } });
    if (!user1 || !user2) return;

    const isSup1 = user1.role === "Supervisor";
    const isSup2 = user2.role === "Supervisor";
    const isFarmer1 = user1.role === "Farmer";
    const isFarmer2 = user2.role === "Farmer";

    if ((isSup1 && isFarmer2) || (isSup2 && isFarmer1)) {
      const supervisorId = isSup1 ? user1.id : user2.id;
      const farmerId = isFarmer1 ? user1.id : user2.id;
      const farmerUser = isFarmer1 ? user1 : user2;

      const activeSupervision = await this.supervisions.findOne({
        where: {
          supervisorId,
          farmerId,
          status: "accepted" as any,
        },
      });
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

  async findAll(): Promise<Message[]> {
    return this.messagesRepository.findAll();
  }

  async findById(id: number): Promise<Message | null> {
    return this.messagesRepository.findById(id);
  }

  async findByUsers(user1Id: number, user2Id: number): Promise<Message[]> {
    await this.validateChatAccess(user1Id, user2Id);
    return this.messagesRepository.findByUsers(user1Id, user2Id);
  }

  async findByReceiverId(receiverId: number): Promise<Message[]> {
    return this.messagesRepository.findByReceiverId(receiverId);
  }

  async create(createMessageDto: CreateMessageDto): Promise<Message> {
    await this.validateChatAccess(
      (createMessageDto as any).senderId,
      (createMessageDto as any).receiverId,
    );
    const message = await this.messagesRepository.create(createMessageDto);
    this.broadcastGateway.broadcastMessage("created", message);
    return message;
  }

  async update(
    id: number,
    updateMessageDto: UpdateMessageDto,
  ): Promise<Message | null> {
    return this.messagesRepository.update(id, updateMessageDto);
  }

  async countUnread(userId: number): Promise<number> {
    return this.messagesRepository.countUnread(userId);
  }

  async markAsRead(id: number): Promise<Message | null> {
    return this.messagesRepository.markAsRead(id);
  }

  async markAllAsRead(user1Id: number, user2Id: number): Promise<void> {
    await this.messagesRepository.markAllAsRead(user1Id, user2Id);
  }

  async delete(id: number): Promise<boolean> {
    return this.messagesRepository.delete(id);
  }

  async getConversation(user1Id: number, user2Id: number): Promise<Message[]> {
    await this.validateChatAccess(user1Id, user2Id);
    return this.messagesRepository.findByUsers(user1Id, user2Id);
  }

  async getSupervisorConversations(supervisorId: number) {
    const supervisions = await this.supervisions.find({
      where: { supervisorId, status: "accepted" as any },
    });
    const farmerIds = supervisions
      .map((s) => Number(s.farmerId))
      .filter((n) => Number.isFinite(n));
    const farmers = farmerIds.length
      ? await this.users.find({ where: { id: In(farmerIds) } })
      : [];
    const farmerById = new Map(farmers.map((f) => [Number(f.id), f]));

    return Promise.all(
      supervisions.map(async (sup: any) => {
        const farmer: any = farmerById.get(Number(sup.farmerId)) || {};
        const conversationMsgs = await this.messagesRepository.findByUsers(
          supervisorId,
          Number(sup.farmerId),
        );
        const lastMsg =
          conversationMsgs.length > 0
            ? conversationMsgs[conversationMsgs.length - 1]
            : null;
        const unreadCount = conversationMsgs.filter(
          (m: any) =>
            Number(m.senderId) === Number(sup.farmerId) && !m.isRead,
        ).length;
        return {
          farmerId: sup.farmerId,
          farmerName:
            sup.farmerName || farmer.name || `Farmer #${sup.farmerId}`,
          farmerEmail: sup.farmerEmail || farmer.email,
          farmerPhone: sup.farmerPhone || farmer.phone,
          farmerLocation:
            sup.farmerLocation ||
            farmer.farmerProfile?.location?.district ||
            farmer.farmerProfile?.location?.villageTown,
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
      }),
    );
  }

  async getFarmerSupervisorChat(farmerId: number) {
    const activeSupervision = await this.supervisions.findOne({
      where: { farmerId, status: "accepted" as any },
      order: { createdAt: "DESC" },
    });
    if (!activeSupervision) {
      return {
        hasActiveSupervisor: false,
        paymentRequired: false,
        message: "No active supervisor assigned.",
      };
    }

    const farmer = await this.users.findOne({ where: { id: farmerId } });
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

    const supervisor: any =
      (await this.users.findOne({
        where: { id: activeSupervision.supervisorId },
      })) || {};
    const conversationMsgs = await this.messagesRepository.findByUsers(
      Number(activeSupervision.supervisorId),
      farmerId,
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
