import {
  Injectable,
  Inject,
  forwardRef,
  BadRequestException,
} from "@nestjs/common";
import {
  AttendanceRepository,
  MarkAttendanceDto,
} from "./attendance.repository";
import { Attendance } from "./entities/attendance.entity";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { User } from "../users/entities/user.entity";
import { NotificationsService } from "../notifications/notifications.service";

@Injectable()
export class AttendanceService {
  constructor(
    private readonly repository: AttendanceRepository,
    @Inject(forwardRef(() => BroadcastGateway))
    private readonly broadcastGateway: BroadcastGateway,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly notifications: NotificationsService,
  ) {}

  /** Tell the worker's farmer a check-in/check-out is waiting for approval. */
  private async notifyFarmer(record: Attendance, kind: "check-in" | "check-out") {
    const farmerId = Number((record as any)?.farmerId);
    if (!farmerId) return;
    const worker = await this.users.findOne({
      where: { id: Number(record.userId) },
    });
    const name = worker?.name || `Worker #${record.userId}`;
    await this.notifications
      .createForUsers([farmerId], {
        type: kind === "check-in" ? "attendance_checkin_request" : "attendance_checkout_request",
        title: `${name} ${kind === "check-in" ? "checked in" : "checked out"} — approve it`,
        body: `Approve or reject the ${kind} on the Attendance page.`,
        link: "/farmer/attendance",
      })
      .catch(() => {});
  }

  async checkIn(dto: MarkAttendanceDto, userId?: number): Promise<Attendance> {
    if (dto.location) {
      const { latitude, longitude, accuracy } = dto.location;
      if (
        !Number.isFinite(Number(latitude)) ||
        !Number.isFinite(Number(longitude)) ||
        Number(latitude) < -90 ||
        Number(latitude) > 90 ||
        Number(longitude) < -180 ||
        Number(longitude) > 180
      ) {
        throw new BadRequestException("Invalid check-in coordinates");
      }
      if (
        accuracy !== undefined &&
        (!Number.isFinite(Number(accuracy)) || Number(accuracy) < 0)
      ) {
        throw new BadRequestException("Invalid location accuracy");
      }
      dto.location = {
        latitude: Number(latitude),
        longitude: Number(longitude),
        accuracy: accuracy === undefined ? undefined : Number(accuracy),
      };
    }
    const record = await this.repository.checkIn(dto, userId);
    this.broadcastGateway.broadcastAttendanceChange("checkIn", record);
    await this.notifyFarmer(record, "check-in");
    return record;
  }

  async getByUser(userId: number): Promise<Attendance[]> {
    return this.repository.findByUser(userId);
  }

  async checkOut(userId: number): Promise<Attendance> {
    const record = await this.repository.checkOut(userId);
    this.broadcastGateway.broadcastAttendanceChange("checkOut", record);
    await this.notifyFarmer(record, "check-out");
    return record;
  }

  async approve(attendanceId: number, farmerId: number): Promise<Attendance> {
    const record = await this.repository.approve(attendanceId, farmerId);
    this.broadcastGateway.broadcastAttendanceChange("approve", record);

    // Notify the specific worker about approval
    if (record.status === "present") {
      this.broadcastGateway.notifyUser(record.userId, "checkin:approved", {
        attendanceId: record.id,
        date: record.date,
        hoursWorked: record.hoursWorked,
      });
    } else if (record.status === "approved") {
      this.broadcastGateway.notifyUser(record.userId, "checkout:approved", {
        attendanceId: record.id,
        date: record.date,
      });
    }

    await this.notifications
      .createForUsers([Number(record.userId)], {
        type: "attendance_approved",
        title: `Attendance approved for ${record.date}`,
        body: "Your check-in was approved by the farmer.",
        link: "/worker/attendance",
        dedupeKey: `attendance:${record.id}:approved`,
      })
      .catch(() => {});

    return record;
  }

  async reject(attendanceId: number, farmerId: number): Promise<Attendance> {
    const record = await this.repository.reject(attendanceId, farmerId);
    this.broadcastGateway.broadcastAttendanceChange("reject", record);

    // Notify the specific worker about rejection
    this.broadcastGateway.notifyUser(record.userId, "attendance:rejected", {
      attendanceId: record.id,
      date: record.date,
      status: record.status,
    });

    await this.notifications
      .createForUsers([Number(record.userId)], {
        type: "attendance_rejected",
        title: `Attendance rejected for ${record.date}`,
        body: "Your attendance entry was rejected by the farmer.",
        link: "/worker/attendance",
        dedupeKey: `attendance:${record.id}:rejected`,
      })
      .catch(() => {});

    return record;
  }

  async update(id: number, dto: MarkAttendanceDto): Promise<Attendance> {
    return this.repository.update(id, dto);
  }

  async getByDate(date: string): Promise<Attendance[]> {
    return this.repository.findByDate(date);
  }

  async getByFarmerAndWorker(
    farmerId: number,
    workerId: number,
  ): Promise<Attendance[]> {
    return this.repository.findByFarmerAndWorker(farmerId, workerId);
  }

  async getByFarmer(farmerId: number): Promise<Attendance[]> {
    return this.repository.findByFarmer(farmerId);
  }


  /** Farm check-in location configured by the farmer (Feature 6). */
  async getFarmLocation(farmerId: number) {
    const farmer: any = await this.users.findOne({ where: { id: farmerId } });
    if (!farmer) throw new BadRequestException("Farmer not found");
    return {
      configured: Boolean(farmer.attendanceLocation),
      location: farmer.attendanceLocation || null,
    };
  }

  async setFarmLocation(
    farmerId: number,
    input: { latitude?: number; longitude?: number; radiusMeters?: number },
  ) {
    const latitude = Number(input?.latitude);
    const longitude = Number(input?.longitude);
    const radiusMeters = Number(input?.radiusMeters);

    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
      throw new BadRequestException("latitude must be between -90 and 90");
    }
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      throw new BadRequestException("longitude must be between -180 and 180");
    }
    if (!Number.isFinite(radiusMeters) || radiusMeters < 25 || radiusMeters > 5000) {
      throw new BadRequestException("radiusMeters must be between 25 and 5000");
    }

    const farmer: any = await this.users.findOne({ where: { id: farmerId } });
    if (!farmer) throw new BadRequestException("Farmer not found");

    farmer.attendanceLocation = {
      latitude,
      longitude,
      radiusMeters,
      updatedAt: new Date().toISOString(),
    };
    await this.users.save(farmer);
    return { configured: true, location: farmer.attendanceLocation };
  }
}
