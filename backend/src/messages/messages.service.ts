import { Injectable } from "@nestjs/common";
import { MessagesRepository } from "./messages.repository";
import { CreateMessageDto } from "./dto/create-message.dto";
import { UpdateMessageDto } from "./dto/update-message.dto";
import { Message } from "./entities/message.entity";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";

@Injectable()
export class MessagesService {
  constructor(
    private readonly messagesRepository: MessagesRepository,
    private readonly broadcastGateway: BroadcastGateway
  ) {}

  findAll(): Message[] {
    return this.messagesRepository.findAll();
  }

  findById(id: number): Message | undefined {
    return this.messagesRepository.findById(id);
  }

  findByUsers(user1Id: number, user2Id: number): Message[] {
    return this.messagesRepository.findByUsers(user1Id, user2Id);
  }

  findByReceiverId(receiverId: number): Message[] {
    return this.messagesRepository.findByReceiverId(receiverId);
  }

  create(createMessageDto: CreateMessageDto): Message {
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
    return this.messagesRepository.findByUsers(user1Id, user2Id);
  }
}
