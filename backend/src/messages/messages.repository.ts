import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Message } from "./entities/message.entity";
import { CreateMessageDto } from "./dto/create-message.dto";
import { UpdateMessageDto } from "./dto/update-message.dto";

@Injectable()
export class MessagesRepository {
  constructor(
    @InjectRepository(Message)
    private readonly repository: Repository<Message>,
  ) {}

  async findAll(): Promise<Message[]> {
    return this.repository.find({ order: { timestamp: "ASC" } });
  }

  async findById(id: number): Promise<Message | null> {
    return this.repository.findOne({ where: { id } });
  }

  async findByUsers(user1Id: number, user2Id: number): Promise<Message[]> {
    return this.repository
      .createQueryBuilder("m")
      .where(
        "(m.sender_id = :a AND m.receiver_id = :b) OR (m.sender_id = :b AND m.receiver_id = :a)",
        { a: user1Id, b: user2Id },
      )
      .orderBy("m.timestamp", "ASC")
      .getMany();
  }

  async findByReceiverId(receiverId: number): Promise<Message[]> {
    return this.repository.find({
      where: { receiverId },
      order: { timestamp: "ASC" },
    });
  }

  async countUnread(receiverId: number): Promise<number> {
    return this.repository.count({
      where: { receiverId, isRead: false } as any,
    });
  }

  async create(createMessageDto: CreateMessageDto): Promise<Message> {
    const timestamp = (createMessageDto as any).timestamp
      ? new Date((createMessageDto as any).timestamp)
      : new Date();
    const message = this.repository.create({
      senderId: (createMessageDto as any).senderId,
      receiverId: (createMessageDto as any).receiverId,
      content: (createMessageDto as any).content,
      timestamp: Number.isNaN(timestamp.getTime()) ? new Date() : timestamp,
      isRead: false,
    });
    return this.repository.save(message);
  }

  async update(
    id: number,
    updateMessageDto: UpdateMessageDto,
  ): Promise<Message | null> {
    const message = await this.findById(id);
    if (!message) return null;
    Object.assign(message, updateMessageDto);
    return this.repository.save(message);
  }

  async markAsRead(id: number): Promise<Message | null> {
    return this.update(id, { isRead: true } as any);
  }

  async markAllAsRead(user1Id: number, user2Id: number): Promise<void> {
    await this.repository
      .createQueryBuilder()
      .update(Message)
      .set({ isRead: true })
      .where("receiver_id = :user1Id AND sender_id = :user2Id AND is_read = false", {
        user1Id,
        user2Id,
      })
      .execute();
  }

  async delete(id: number): Promise<boolean> {
    const result = await this.repository.delete({ id });
    return (result.affected || 0) > 0;
  }
}
