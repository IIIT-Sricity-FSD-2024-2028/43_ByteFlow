import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UsePipes,
  ValidationPipe,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { MessagesService } from "./messages.service";
import { CreateMessageDto } from "./dto/create-message.dto";
import { UpdateMessageDto } from "./dto/update-message.dto";
import { Message } from "./entities/message.entity";

@Controller("messages")
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Get("conversation")
  getConversation(
    @Query("user1Id") user1Id: string,
    @Query("user2Id") user2Id: string
  ): { success: boolean; data: Message[] } {
    const u1Id = parseInt(user1Id);
    const u2Id = parseInt(user2Id);

    if (isNaN(u1Id) || isNaN(u2Id)) {
      throw new BadRequestException("Invalid user IDs");
    }

    return {
      success: true,
      data: this.messagesService.getConversation(u1Id, u2Id),
    };
  }

  @Get("user/:userId")
  getByUser(
    @Param("userId") userId: string
  ): { success: boolean; data: Message[] } {
    const uid = parseInt(userId);
    if (isNaN(uid)) {
      throw new BadRequestException("Invalid user ID");
    }

    return {
      success: true,
      data: this.messagesService.findByReceiverId(uid),
    };
  }

  @Get(":id")
  findById(
    @Param("id") id: string
  ): { success: boolean; data: Message } {
    const msgId = parseInt(id);
    if (isNaN(msgId)) {
      throw new BadRequestException("Invalid message ID");
    }

    const message = this.messagesService.findById(msgId);
    if (!message) {
      throw new NotFoundException(`Message with ID ${id} not found`);
    }

    return {
      success: true,
      data: message,
    };
  }

  @Post()
  @UsePipes(new ValidationPipe({ transform: true }))
  create(
    @Body() createMessageDto: CreateMessageDto
  ): { success: boolean; data: Message } {
    const message = this.messagesService.create(createMessageDto);
    return {
      success: true,
      data: message,
    };
  }

  @Put(":id")
  @UsePipes(new ValidationPipe({ transform: true }))
  update(
    @Param("id") id: string,
    @Body() updateMessageDto: UpdateMessageDto
  ): { success: boolean; data: Message } {
    const msgId = parseInt(id);
    if (isNaN(msgId)) {
      throw new BadRequestException("Invalid message ID");
    }

    const message = this.messagesService.update(msgId, updateMessageDto);
    if (!message) {
      throw new NotFoundException(`Message with ID ${id} not found`);
    }

    return {
      success: true,
      data: message,
    };
  }

  @Put(":id/read")
  markAsRead(
    @Param("id") id: string
  ): { success: boolean; data: Message } {
    const msgId = parseInt(id);
    if (isNaN(msgId)) {
      throw new BadRequestException("Invalid message ID");
    }

    const message = this.messagesService.markAsRead(msgId);
    if (!message) {
      throw new NotFoundException(`Message with ID ${id} not found`);
    }

    return {
      success: true,
      data: message,
    };
  }

  @Put("conversation/read")
  markConversationAsRead(
    @Query("user1Id") user1Id: string,
    @Query("user2Id") user2Id: string
  ): { success: boolean; message: string } {
    const u1Id = parseInt(user1Id);
    const u2Id = parseInt(user2Id);

    if (isNaN(u1Id) || isNaN(u2Id)) {
      throw new BadRequestException("Invalid user IDs");
    }

    this.messagesService.markAllAsRead(u1Id, u2Id);
    return {
      success: true,
      message: "All messages marked as read",
    };
  }

  @Delete(":id")
  delete(
    @Param("id") id: string
  ): { success: boolean; message: string } {
    const msgId = parseInt(id);
    if (isNaN(msgId)) {
      throw new BadRequestException("Invalid message ID");
    }

    const deleted = this.messagesService.delete(msgId);
    if (!deleted) {
      throw new NotFoundException(`Message with ID ${id} not found`);
    }

    return {
      success: true,
      message: "Message deleted successfully",
    };
  }
}
