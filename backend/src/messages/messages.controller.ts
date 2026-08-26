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
import {
  ApiTags,
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiResponse,
} from "@nestjs/swagger";
import { MessagesService } from "./messages.service";
import { CreateMessageDto } from "./dto/create-message.dto";
import { UpdateMessageDto } from "./dto/update-message.dto";
import { Message } from "./entities/message.entity";

@ApiTags("Messages")
@ApiBearerAuth("x-role")
@ApiHeader({
  name: "x-role",
  description: "User role: Superuser, Supervisor, Farmer, or Worker",
  required: true,
})
@Controller("messages")
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Get("supervisor/:supervisorId/conversations")
  @ApiOperation({
    summary:
      "Get conversation summaries with all assigned farmers for a supervisor",
  })
  @ApiResponse({
    status: 200,
    description: "Returns list of active farmer conversations",
  })
  getSupervisorConversations(@Param("supervisorId") supervisorIdStr: string) {
    const supervisorId = parseInt(supervisorIdStr, 10);
    if (isNaN(supervisorId)) {
      throw new BadRequestException("Invalid supervisor ID");
    }
    return {
      success: true,
      data: this.messagesService.getSupervisorConversations(supervisorId),
    };
  }

  @Get("farmer/:farmerId/supervisor-chat")
  @ApiOperation({ summary: "Get supervisor chat info for a farmer" })
  @ApiResponse({
    status: 200,
    description: "Returns supervisor chat details if active",
  })
  getFarmerSupervisorChat(@Param("farmerId") farmerIdStr: string) {
    const farmerId = parseInt(farmerIdStr, 10);
    if (isNaN(farmerId)) {
      throw new BadRequestException("Invalid farmer ID");
    }
    return {
      success: true,
      data: this.messagesService.getFarmerSupervisorChat(farmerId),
    };
  }

  @Get("conversation")
  @ApiOperation({ summary: "Get conversation between two users" })
  @ApiResponse({ status: 200, description: "Returns list of messages" })
  getConversation(
    @Query("user1Id") user1Id: string,
    @Query("user2Id") user2Id: string,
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
  @ApiOperation({ summary: "Get messages for a specific user" })
  @ApiResponse({ status: 200, description: "Returns list of messages" })
  getByUser(@Param("userId") userId: string): {
    success: boolean;
    data: Message[];
  } {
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
  @ApiOperation({ summary: "Get message by ID" })
  @ApiResponse({ status: 200, description: "Returns message details" })
  @ApiResponse({ status: 404, description: "Message not found" })
  findById(@Param("id") id: string): { success: boolean; data: Message } {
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
  @ApiOperation({ summary: "Send a new message" })
  @ApiResponse({ status: 201, description: "Message sent successfully" })
  create(@Body() createMessageDto: CreateMessageDto): {
    success: boolean;
    data: Message;
  } {
    const message = this.messagesService.create(createMessageDto);
    return {
      success: true,
      data: message,
    };
  }

  @Put(":id")
  @UsePipes(new ValidationPipe({ transform: true }))
  @ApiOperation({ summary: "Update a message" })
  @ApiResponse({ status: 200, description: "Message updated successfully" })
  @ApiResponse({ status: 404, description: "Message not found" })
  update(
    @Param("id") id: string,
    @Body() updateMessageDto: UpdateMessageDto,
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
  @ApiOperation({ summary: "Mark a message as read" })
  @ApiResponse({ status: 200, description: "Message marked as read" })
  @ApiResponse({ status: 404, description: "Message not found" })
  markAsRead(@Param("id") id: string): { success: boolean; data: Message } {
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
  @ApiOperation({ summary: "Mark all messages in a conversation as read" })
  @ApiResponse({ status: 200, description: "Messages marked as read" })
  markConversationAsRead(
    @Query("user1Id") user1Id: string,
    @Query("user2Id") user2Id: string,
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
  @ApiOperation({ summary: "Delete a message" })
  @ApiResponse({ status: 200, description: "Message deleted successfully" })
  @ApiResponse({ status: 404, description: "Message not found" })
  delete(@Param("id") id: string): { success: boolean; message: string } {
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
