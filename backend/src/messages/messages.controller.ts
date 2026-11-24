import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  Headers,
  UseGuards,
  UsePipes,
  ValidationPipe,
  ForbiddenException,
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
import { UserRole } from "../common/enums/role.enum";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { User } from "../users/entities/user.entity";
import { Roles } from "../common/decorators/roles.decorator";
import { RolesGuard } from "../common/guards/roles.guard";
import { MessagesService } from "./messages.service";
import { CreateMessageDto } from "./dto/create-message.dto";
import { UpdateMessageDto } from "./dto/update-message.dto";
import { Message } from "./entities/message.entity";
import { isWorkerOfFarmer } from "../worker-farmer-requests/farmer-worker-ids";

@ApiTags("Messages")
@ApiBearerAuth("x-role")
@ApiHeader({
  name: "x-role",
  description: "User role: Admin, Supervisor, Farmer, or Worker",
  required: true,
})
@Controller("messages")
@UseGuards(RolesGuard)
export class MessagesController {
  constructor(
    private readonly messagesService: MessagesService,
    @InjectRepository(User)
    private readonly users: Repository<User>,
  ) {}

  /**
   * Object-level check for single-message routes: a role gate alone let any
   * farmer/supervisor read, edit or delete a message between two other users.
   */
  private async assertMessageParticipant(
    msgId: number,
    callerId: string,
    callerRole: string,
  ): Promise<void> {
    if (callerRole === UserRole.SUPERUSER) return;
    const message = await this.messagesService.findById(msgId);
    if (!message) return; // caller turns this into a 404
    const caller = parseInt(callerId, 10);
    if (
      Number(message.senderId) !== caller &&
      Number(message.receiverId) !== caller
    ) {
      throw new ForbiddenException(
        "You can only access messages you participate in.",
      );
    }
  }

  /** Role-scope guard for self-owned resources (farmers/workers read only their own). */
  private assertSelfOrAdmin(role: string, callerId: number, targetId: number) {
    const selfRoles = [UserRole.FARMER, UserRole.SUPERVISOR, UserRole.WORKER];
    if (selfRoles.includes(role as any) && targetId !== callerId) {
      throw new ForbiddenException(
        "You can only access your own conversations.",
      );
    }
  }

  @Get("supervisor/:supervisorId/conversations")
  @Roles(UserRole.SUPERVISOR, UserRole.SUPERUSER)
  @ApiOperation({
    summary:
      "Get conversation summaries with all assigned farmers for a supervisor",
  })
  @ApiResponse({
    status: 200,
    description: "Returns list of active farmer conversations",
  })
  async getSupervisorConversations(
    @Param("supervisorId") supervisorIdStr: string,
    @Headers("x-user-id") callerId: string,
    @Headers("x-role") callerRole: string,
  ) {
    const supervisorId = parseInt(supervisorIdStr, 10);
    if (isNaN(supervisorId)) {
      throw new BadRequestException("Invalid supervisor ID");
    }
    this.assertSelfOrAdmin(callerRole || "", parseInt(callerId, 10), supervisorId);
    return {
      success: true,
      data: await this.messagesService.getSupervisorConversations(supervisorId),
    };
  }

  @Get("farmer/:farmerId/supervisor-chat")
  @Roles(UserRole.FARMER, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get supervisor chat info for a farmer" })
  @ApiResponse({
    status: 200,
    description: "Returns supervisor chat details if active",
  })
  async getFarmerSupervisorChat(
    @Param("farmerId") farmerIdStr: string,
    @Headers("x-user-id") callerId: string,
    @Headers("x-role") callerRole: string,
  ) {
    const farmerId = parseInt(farmerIdStr, 10);
    if (isNaN(farmerId)) {
      throw new BadRequestException("Invalid farmer ID");
    }
    this.assertSelfOrAdmin(callerRole || "", parseInt(callerId, 10), farmerId);
    return {
      success: true,
      data: await this.messagesService.getFarmerSupervisorChat(farmerId),
    };
  }

  @Get("conversation")
  @Roles(UserRole.FARMER, UserRole.SUPERVISOR, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get conversation between two users" })
  @ApiResponse({ status: 200, description: "Returns list of messages" })
  async getConversation(
    @Query("user1Id") user1Id: string,
    @Query("user2Id") user2Id: string,
    @Headers("x-user-id") callerId: string,
    @Headers("x-role") callerRole: string,
  ): Promise<{ success: boolean; data: Message[] }> {
    const u1Id = parseInt(user1Id);
    const u2Id = parseInt(user2Id);

    if (isNaN(u1Id) || isNaN(u2Id)) {
      throw new BadRequestException("Invalid user IDs");
    }

    // A conversation is readable only by its two participants (Superuser may
    // audit). Without this, any authorised role could read someone else's chat
    // just by guessing two ids.
    const caller = parseInt(callerId, 10);
    if (
      callerRole !== UserRole.SUPERUSER &&
      caller !== u1Id &&
      caller !== u2Id
    ) {
      throw new ForbiddenException(
        "You can only read conversations you participate in.",
      );
    }

    return {
      success: true,
      data: await this.messagesService.getConversation(u1Id, u2Id),
    };
  }

  @Get("user/:userId")
  @Roles(UserRole.FARMER, UserRole.SUPERVISOR, UserRole.WORKER, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get messages for a specific user" })
  @ApiResponse({ status: 200, description: "Returns list of messages" })
  async getByUser(
    @Param("userId") userId: string,
    @Headers("x-user-id") callerId: string,
    @Headers("x-role") callerRole: string,
  ): Promise<{
    success: boolean;
    data: Message[];
  }> {
    const uid = parseInt(userId);
    if (isNaN(uid)) {
      throw new BadRequestException("Invalid user ID");
    }
    this.assertSelfOrAdmin(callerRole || "", parseInt(callerId, 10), uid);

    return {
      success: true,
      data: await this.messagesService.findByReceiverId(uid),
    };
  }

  @Get("unread-count")
  @Roles(UserRole.FARMER, UserRole.SUPERVISOR, UserRole.WORKER, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get my unread message count" })
  async getUnreadCount(@Headers("x-user-id") userId: string) {
    const id = parseInt(userId, 10);
    if (!id) throw new BadRequestException("User ID is required in header x-user-id");
    return {
      success: true,
      data: { count: await this.messagesService.countUnread(id) },
    };
  }

  @Get(":id")
  @Roles(UserRole.FARMER, UserRole.SUPERVISOR, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get message by ID" })
  @ApiResponse({ status: 200, description: "Returns message details" })
  @ApiResponse({ status: 404, description: "Message not found" })
  async findById(
    @Param("id") id: string,
    @Headers("x-user-id") callerId: string,
    @Headers("x-role") callerRole: string,
  ): Promise<{ success: boolean; data: Message }> {
    const msgId = parseInt(id);
    if (isNaN(msgId)) {
      throw new BadRequestException("Invalid message ID");
    }
    await this.assertMessageParticipant(msgId, callerId, callerRole);

    const message = await this.messagesService.findById(msgId);
    if (!message) {
      throw new NotFoundException(`Message with ID ${id} not found`);
    }

    return {
      success: true,
      data: message,
    };
  }

  @Post()
  @Roles(UserRole.FARMER, UserRole.SUPERVISOR, UserRole.SUPERUSER)
  @UsePipes(new ValidationPipe({ transform: true }))
  @ApiOperation({ summary: "Send a new message" })
  @ApiResponse({ status: 201, description: "Message sent successfully" })
  async create(
    @Body() createMessageDto: CreateMessageDto,
    @Headers("x-user-id") callerId: string,
    @Headers("x-role") callerRole: string,
  ): Promise<{
    success: boolean;
    data: Message;
  }> {
    // A message must be sent as the authenticated caller (Superuser excepted),
    // otherwise anyone could spoof the sender of a chat message.
    const caller = parseInt(callerId, 10);
    if (
      callerRole !== UserRole.SUPERUSER &&
      Number(createMessageDto.senderId) !== caller
    ) {
      throw new ForbiddenException("You can only send messages as yourself.");
    }

    // Messages to a worker: only their own assigned farmer may send them,
    // as themselves (so a worker's notifications can be trusted).
    const receiver = await this.users.findOne({
      where: { id: Number(createMessageDto.receiverId) },
    });
    if (receiver?.role === UserRole.WORKER && callerRole !== UserRole.SUPERUSER) {
      if (
        callerRole !== UserRole.FARMER ||
        !(await isWorkerOfFarmer(this.users.manager, caller, receiver.id))
      ) {
        throw new ForbiddenException("You can only message workers assigned to your farm.");
      }
    }

    const message = await this.messagesService.create(createMessageDto);
    return {
      success: true,
      data: message,
    };
  }

  @Put(":id")
  @Roles(UserRole.FARMER, UserRole.SUPERVISOR, UserRole.SUPERUSER)
  @UsePipes(new ValidationPipe({ transform: true }))
  @ApiOperation({ summary: "Update a message" })
  @ApiResponse({ status: 200, description: "Message updated successfully" })
  @ApiResponse({ status: 404, description: "Message not found" })
  async update(
    @Param("id") id: string,
    @Body() updateMessageDto: UpdateMessageDto,
    @Headers("x-user-id") callerId: string,
    @Headers("x-role") callerRole: string,
  ): Promise<{ success: boolean; data: Message }> {
    const msgId = parseInt(id);
    if (isNaN(msgId)) {
      throw new BadRequestException("Invalid message ID");
    }
    await this.assertMessageParticipant(msgId, callerId, callerRole);

    const message = await this.messagesService.update(msgId, updateMessageDto);
    if (!message) {
      throw new NotFoundException(`Message with ID ${id} not found`);
    }

    return {
      success: true,
      data: message,
    };
  }

  @Put("conversation/read")
  @Roles(UserRole.FARMER, UserRole.SUPERVISOR, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Mark all messages in a conversation as read" })
  @ApiResponse({ status: 200, description: "Messages marked as read" })
  async markConversationAsRead(
    @Query("user1Id") user1Id: string,
    @Query("user2Id") user2Id: string,
    @Headers("x-user-id") callerId: string,
    @Headers("x-role") callerRole: string,
  ): Promise<{ success: boolean; message: string }> {
    const u1Id = parseInt(user1Id);
    const u2Id = parseInt(user2Id);

    if (isNaN(u1Id) || isNaN(u2Id)) {
      throw new BadRequestException("Invalid user IDs");
    }

    const caller = parseInt(callerId, 10);
    if (
      callerRole !== UserRole.SUPERUSER &&
      caller !== u1Id &&
      caller !== u2Id
    ) {
      throw new ForbiddenException(
        "You can only update conversations you participate in.",
      );
    }

    await this.messagesService.markAllAsRead(u1Id, u2Id);
    return {
      success: true,
      message: "All messages marked as read",
    };
  }

  @Put(":id/read")
  @Roles(UserRole.FARMER, UserRole.SUPERVISOR, UserRole.WORKER, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Mark a message as read" })
  @ApiResponse({ status: 200, description: "Message marked as read" })
  @ApiResponse({ status: 404, description: "Message not found" })
  async markAsRead(
    @Param("id") id: string,
    @Headers("x-user-id") callerId: string,
    @Headers("x-role") callerRole: string,
  ): Promise<{ success: boolean; data: Message }> {
    const msgId = parseInt(id);
    if (isNaN(msgId)) {
      throw new BadRequestException("Invalid message ID");
    }

    await this.assertMessageParticipant(msgId, callerId, callerRole);

    const message = await this.messagesService.markAsRead(msgId);
    if (!message) {
      throw new NotFoundException(`Message with ID ${id} not found`);
    }

    return {
      success: true,
      data: message,
    };
  }

  @Delete(":id")
  @Roles(UserRole.FARMER, UserRole.SUPERVISOR, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Delete a message" })
  @ApiResponse({ status: 200, description: "Message deleted successfully" })
  @ApiResponse({ status: 404, description: "Message not found" })
  async delete(
    @Param("id") id: string,
    @Headers("x-user-id") callerId: string,
    @Headers("x-role") callerRole: string,
  ): Promise<{ success: boolean; message: string }> {
    const msgId = parseInt(id);
    if (isNaN(msgId)) {
      throw new BadRequestException("Invalid message ID");
    }
    await this.assertMessageParticipant(msgId, callerId, callerRole);

    const deleted = await this.messagesService.delete(msgId);
    if (!deleted) {
      throw new NotFoundException(`Message with ID ${id} not found`);
    }

    return {
      success: true,
      message: "Message deleted successfully",
    };
  }
}
