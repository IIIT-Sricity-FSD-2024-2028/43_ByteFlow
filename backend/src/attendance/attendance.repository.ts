import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, IsNull, Repository } from "typeorm";
import { Attendance } from "./entities/attendance.entity";
import { User } from "../users/entities/user.entity";
import { ClockService } from "../common/clock/clock.service";
import { evaluateAttendanceLocation } from "./location.util";

export interface MarkAttendanceDto {
  userId?: number;
  farmerId?: number;
  date?: string;
  location?: { latitude: number; longitude: number; accuracy?: number };
  locationError?: string;
}

@Injectable()
export class AttendanceRepository {
  constructor(
    @InjectRepository(Attendance)
    private readonly repository: Repository<Attendance>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly clock: ClockService,
  ) {}

  async findByUser(userId: number): Promise<Attendance[]> {
    return this.repository.find({
      where: { userId },
      order: { date: "DESC", id: "DESC" },
    });
  }

  async findByUserAndDate(
    userId: number,
    date: string,
  ): Promise<Attendance | undefined> {
    const record = await this.repository.findOne({
      where: { userId, date },
      order: { id: "DESC" },
    });
    return record || undefined;
  }

  async findByUserAndFarmer(
    userId: number,
    farmerId: number,
    date: string,
  ): Promise<Attendance | undefined> {
    const record = await this.repository.findOne({
      where: { userId, farmerId, date },
      order: { id: "DESC" },
    });
    return record || undefined;
  }

  /** Today's open session: checked in (pending or accepted) and not yet checked out. */
  async findActiveByUser(userId: number): Promise<Attendance | undefined> {
    const today = this.clock.today();
    const record = await this.repository
      .createQueryBuilder("a")
      .where("a.user_id = :userId AND a.date = :today", { userId, today })
      .andWhere("a.status NOT IN ('approved','rejected')")
      .orderBy("a.id", "DESC")
      .getOne();
    return record || undefined;
  }

  async checkIn(dto: MarkAttendanceDto, userId?: number): Promise<Attendance> {
    const targetUserId = userId || dto.userId;
    const date = dto.date || this.clock.today();

    if (dto.farmerId) {
      const existingSameFarmer = await this.findByUserAndFarmer(
        targetUserId,
        dto.farmerId,
        date,
      );
      // A checked-out session (approval pending or done) doesn't block a new
      // check-in; only a session that is still open does.
      if (
        existingSameFarmer &&
        (existingSameFarmer.status === "pending_checkin" ||
          existingSameFarmer.status === "present")
      ) {
        return existingSameFarmer;
      }
    }

    const activeRecord = await this.findActiveByUser(targetUserId);
    if (activeRecord) return activeRecord;

    const farmer = dto.farmerId
      ? await this.users.findOne({ where: { id: dto.farmerId } })
      : null;
    const locationVerification = evaluateAttendanceLocation(
      (farmer as any)?.attendanceLocation || null,
      dto.location,
      dto.locationError,
    );

    const attendance = this.repository.create({
      userId: targetUserId,
      farmerId: dto.farmerId || null,
      date,
      checkIn: new Date().toTimeString().split(" ")[0],
      status: "pending_checkin",
      hoursWorked: 0,
      checkInLocation: dto.location
        ? {
            latitude: Number(dto.location.latitude),
            longitude: Number(dto.location.longitude),
            accuracy: dto.location.accuracy,
            capturedAt: new Date().toISOString(),
          }
        : null,
      locationVerification,
    } as any) as unknown as Attendance;

    try {
      return await this.repository.save(attendance);
    } catch (err: any) {
      // Partial unique index: a concurrent request already created the active
      // session for this worker/date. Return that row instead of failing.
      if (err?.driverError?.code === "23505") {
        const existing = await this.findActiveByUser(targetUserId);
        if (existing) return existing;
      }
      throw err;
    }
  }

  private hoursBetween(start?: string, end?: string): number {
    if (!start || !end) return 0;
    const [sh, sm, ss = 0] = start.split(":").map(Number);
    const [eh, em, es = 0] = end.split(":").map(Number);
    let seconds = eh * 3600 + em * 60 + es - (sh * 3600 + sm * 60 + ss);
    if (seconds < 0) seconds += 24 * 3600;
    return Math.round((seconds / 3600) * 100) / 100;
  }

  async checkOut(userId: number): Promise<Attendance> {
    const today = this.clock.today();
    const record = await this.repository
      .createQueryBuilder("a")
      .where("a.user_id = :userId AND a.date = :today", { userId, today })
      .andWhere("a.status IN ('pending_checkin','present')")
      .orderBy("a.id", "DESC")
      .getOne();

    if (!record) {
      throw new NotFoundException(
        "No active attendance record found. Please check in first.",
      );
    }
    if (record.status === "pending_checkin") {
      throw new BadRequestException(
        "Cannot check out while check-in is still pending farmer approval.",
      );
    }
    if (record.checkOut) {
      throw new BadRequestException("Already checked out for this session.");
    }

    record.checkOut = new Date().toTimeString().split(" ")[0];
    record.status = "pending_checkout";
    record.hoursWorked = this.hoursBetween(record.checkIn, record.checkOut);
    return this.repository.save(record);
  }

  async approve(attendanceId: number, farmerId: number): Promise<Attendance> {
    const record = await this.repository.findOne({
      where: { id: attendanceId },
    });
    if (!record) throw new NotFoundException("Attendance not found");

    await this.assertFarmerOwnsRecord(record, farmerId);
    if (record.status === "present" || record.status === "approved") {
      throw new BadRequestException("Attendance already approved.");
    }
    if (record.status === "rejected") {
      throw new BadRequestException(
        "Cannot approve a rejected attendance record.",
      );
    }

    if (record.status === "pending_checkin") {
      record.status = "present";
      record.hoursWorked = 0;
    } else if (record.status === "pending_checkout") {
      record.status = "approved";
    }
    return this.repository.save(record);
  }

  async reject(attendanceId: number, farmerId: number): Promise<Attendance> {
    const record = await this.repository.findOne({
      where: { id: attendanceId },
    });
    if (!record) throw new NotFoundException("Attendance not found");

    await this.assertFarmerOwnsRecord(record, farmerId);
    if (
      record.status !== "pending_checkin" &&
      record.status !== "pending_checkout"
    ) {
      throw new BadRequestException(
        "Can only reject pending attendance records.",
      );
    }

    record.status = "rejected";
    record.hoursWorked = 0;
    return this.repository.save(record);
  }

  async findByFarmerAndWorker(
    farmerId: number,
    workerId: number,
  ): Promise<Attendance[]> {
    return this.repository.find({
      where: { farmerId, userId: workerId },
      order: { date: "DESC", id: "DESC" },
    });
  }

  async findByFarmer(farmerId: number): Promise<Attendance[]> {
    return this.repository.find({
      where: { farmerId },
      order: { date: "DESC", id: "DESC" },
    });
  }

  async update(id: number, dto: MarkAttendanceDto): Promise<Attendance> {
    const record = await this.repository.findOne({ where: { id } });
    if (!record) throw new NotFoundException("Attendance not found");
    if (dto.userId) record.userId = dto.userId;
    if (dto.date) record.date = dto.date;
    if (dto.farmerId) record.farmerId = dto.farmerId;
    return this.repository.save(record);
  }

  async findByDate(date: string): Promise<Attendance[]> {
    return this.repository.find({
      where: { date },
      order: { id: "ASC" },
    });
  }

  async findByDateForFarmer(
    date: string,
    farmerId: number,
  ): Promise<Attendance[]> {
    const workers = await this.users.find({
      where: [
        { role: "Worker" as any, assignedFarmerId: farmerId },
        { role: "Worker" as any, createdBy: farmerId },
      ],
      select: { id: true },
    });
    const workerIds = workers.map((worker) => Number(worker.id));
    const where: any[] = [{ date, farmerId }];
    if (workerIds.length) {
      where.push({ date, farmerId: IsNull(), userId: In(workerIds) });
    }
    return this.repository.find({ where, order: { id: "ASC" } });
  }

  private async assertFarmerOwnsRecord(
    record: Attendance,
    farmerId: number,
  ): Promise<void> {
    if (record.farmerId != null) {
      if (Number(record.farmerId) !== Number(farmerId)) {
        throw new ForbiddenException(
          "You can only manage attendance for your own workers.",
        );
      }
      return;
    }

    const worker = await this.users.findOne({
      where: [
        { id: record.userId, assignedFarmerId: farmerId },
        { id: record.userId, createdBy: farmerId },
      ],
      select: { id: true },
    });
    if (!worker) {
      throw new ForbiddenException(
        "You can only manage attendance for your own workers.",
      );
    }
  }
}
