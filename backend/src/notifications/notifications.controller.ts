import {
  BadRequestException,
  Controller,
  Get,
  Headers,
  Post,
  Body,
  Param,
  Patch,
  Query,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { NotificationsService } from "./notifications.service";
import { inMemoryStore } from "../common/data-store";

function requireUserId(raw: string | undefined): number {
  const id = parseInt(String(raw || ""), 10);
  if (!id) throw new BadRequestException("User ID is required in header x-user-id");
  return id;
}

@ApiTags("Notifications")
@Controller("notifications")
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Post("report-request")
  @ApiOperation({ summary: "Ask the assigned supervisor for an updated crop report" })
  async requestReport(
    @Headers("x-user-id") rawUserId: string,
    @Headers("x-role") role: string,
    @Body() body: { cropId?: number },
  ) {
    const farmerId = requireUserId(rawUserId);
    if (String(role).toLowerCase() !== "farmer") {
      throw new BadRequestException("Only farmers can request a crop report");
    }
    const supervision = (inMemoryStore.supervisions || []).find(
      (item: any) => Number(item.farmerId) === farmerId && item.status === "accepted",
    );
    const supervisorId = Number(supervision?.supervisorId);
    if (!supervisorId) {
      throw new BadRequestException("You need an assigned supervisor to request a report");
    }
    const farmer = (inMemoryStore.users || []).find((user: any) => Number(user.id) === farmerId);
    const farmerCrops = (inMemoryStore.crops || []).filter(
      (item: any) => Number(item.createdBy) === farmerId,
    );
    const crop = body?.cropId
      ? farmerCrops.find((item: any) => Number(item.id) === Number(body.cropId))
      : [...farmerCrops].sort((a: any, b: any) =>
          new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime(),
        )[0];
    const farmerName = farmer?.name
      || `${farmer?.firstName || ""} ${farmer?.lastName || ""}`.trim()
      || `Farmer #${farmerId}`;
    return this.service.create({
      userId: supervisorId,
      type: "report_request",
      title: crop ? "Crop report requested" : "Farm report requested",
      body: crop
        ? `${farmerName} requested an updated report for ${crop.name || crop.cropName || "this crop"}.`
        : `${farmerName} requested the latest farm report.`,
      link: "/supervisor/dashboard",
      farmerId,
      farmerName,
      cropId: crop ? Number(crop.id) : undefined,
      cropName: crop?.name || crop?.cropName,
      cropSeason: crop?.season,
      cropField: crop?.field,
    });
  }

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
