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
  async approve(userId: number): Promise<Attendance> {
    const record = await this.repository.approve(userId);
    this.broadcastGateway.broadcastAttendanceChange("approve", record);
    return record;
  }
  async update(id: number, dto: MarkAttendanceDto): Promise<Attendance> {
    return this.repository.update(id, dto);
  }
  async getByDate(date: string): Promise<Attendance[]> {
    return this.repository.findByDate(date);
  }
}
