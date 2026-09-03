import { Injectable, Inject, forwardRef } from "@nestjs/common";
import {
  AttendanceRepository,
  MarkAttendanceDto,
} from "./attendance.repository";
import { Attendance } from "./entities/attendance.entity";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";

@Injectable()
export class AttendanceService {
  constructor(
    private readonly repository: AttendanceRepository,
    @Inject(forwardRef(() => BroadcastGateway))
    private readonly broadcastGateway: BroadcastGateway,
  ) {}

  async checkIn(dto: MarkAttendanceDto, userId?: number): Promise<Attendance> {
    const record = await this.repository.checkIn(dto, userId);
    this.broadcastGateway.broadcastAttendanceChange("checkIn", record);
    return record;
  }

  async getByUser(userId: number): Promise<Attendance[]> {
    return this.repository.findByUser(userId);
  }

  async checkOut(userId: number): Promise<Attendance> {
    const record = await this.repository.checkOut(userId);
    this.broadcastGateway.broadcastAttendanceChange("checkOut", record);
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
}
