import {
  BadRequestException,
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Query,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { NotificationsService } from "./notifications.service";

function requireUserId(raw: string | undefined): number {
  const id = parseInt(String(raw || ""), 10);
  if (!id) throw new BadRequestException("User ID is required in header x-user-id");
  return id;
}

@ApiTags("Notifications")
@Controller("notifications")
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: "List the signed-in user's notifications" })
  async list(
    @Headers("x-user-id") userId: string,
    @Query("unread") unread?: string,
  ) {
    return this.service.list(requireUserId(userId), unread === "true" || unread === "1");
  }

  @Get("unread-count")
  @ApiOperation({ summary: "Unread notification count for the signed-in user" })
  async unreadCount(@Headers("x-user-id") userId: string) {
    return { count: await this.service.unreadCount(requireUserId(userId)) };
  }

  @Patch("read-all")
  @ApiOperation({ summary: "Mark every notification as read" })
  markAllRead(@Headers("x-user-id") userId: string) {
    return this.service.markAllRead(requireUserId(userId));
  }

  @Patch(":id/read")
  @ApiOperation({ summary: "Mark one notification as read" })
  async markRead(@Param("id") id: string, @Headers("x-user-id") userId: string) {
    return this.service.markRead(parseInt(id, 10), requireUserId(userId));
  }
}
