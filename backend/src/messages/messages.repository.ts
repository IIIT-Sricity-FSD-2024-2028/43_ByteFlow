import { Injectable } from "@nestjs/common";
import { Message } from "./entities/message.entity";
import { CreateMessageDto } from "./dto/create-message.dto";
import { UpdateMessageDto } from "./dto/update-message.dto";
import {
  inMemoryStore,
  getNextId,
  saveStore,
} from "../common/data-store";

@Injectable()
export class MessagesRepository {
  findAll(): Message[] {
    return inMemoryStore.messages || [];
  }

  findById(id: number): Message | undefined {
    return (inMemoryStore.messages || []).find((msg) => msg.id === id);
  }

  findByUsers(user1Id: number, user2Id: number): Message[] {
    return (inMemoryStore.messages || [])
      .filter(
        (msg) =>
          (msg.senderId === user1Id && msg.receiverId === user2Id) ||
          (msg.senderId === user2Id && msg.receiverId === user1Id)
      )
      .sort(
        (a, b) =>
          new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
      );
  }

  findByReceiverId(receiverId: number): Message[] {
    return (inMemoryStore.messages || [])
      .filter((msg) => msg.receiverId === receiverId)
      .sort(
        (a, b) =>
          new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
      );
  }

  create(createMessageDto: CreateMessageDto): Message {
    if (!inMemoryStore.messages) {
      inMemoryStore.messages = [];
    }

    const newMessage: Message = {
      id: getNextId("messages"),
      senderId: createMessageDto.senderId,
      receiverId: createMessageDto.receiverId,
      content: createMessageDto.content,
      timestamp:
        createMessageDto.timestamp || new Date().toISOString(),
      isRead: false,
    };

    inMemoryStore.messages.push(newMessage);
    saveStore();
    return newMessage;
  }

  update(id: number, updateMessageDto: UpdateMessageDto): Message | undefined {
    const messageIndex = (inMemoryStore.messages || []).findIndex(
      (msg) => msg.id === id
    );
    if (messageIndex === -1) return undefined;

    inMemoryStore.messages[messageIndex] = {
      ...inMemoryStore.messages[messageIndex],
      ...updateMessageDto,
    };

    saveStore();
    return inMemoryStore.messages[messageIndex];
  }

  markAsRead(id: number): Message | undefined {
    return this.update(id, { isRead: true });
  }

  markAllAsRead(user1Id: number, user2Id: number): void {
    if (!inMemoryStore.messages) return;

    inMemoryStore.messages = inMemoryStore.messages.map((msg) => {
      if (
        msg.receiverId === user1Id &&
        msg.senderId === user2Id &&
        !msg.isRead
      ) {
        return { ...msg, isRead: true };
      }
      return msg;
    });

    saveStore();
  }

  delete(id: number): boolean {
    if (!inMemoryStore.messages) return false;

    const initialLength = inMemoryStore.messages.length;
    inMemoryStore.messages = inMemoryStore.messages.filter(
      (msg) => msg.id !== id
    );

    if (initialLength !== inMemoryStore.messages.length) {
      saveStore();
      return true;
    }
    return false;
  }
}
