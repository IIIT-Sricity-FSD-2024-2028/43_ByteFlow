import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from "@nestjs/common";
import { Attendance } from "./entities/attendance.entity";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";
import { evaluateAttendanceLocation } from "./location.util";

export interface MarkAttendanceDto {
  userId: number;
  farmerId?: number;
  date?: string;
  location?: { latitude: number; longitude: number; accuracy?: number };
  locationError?: string;
}

@Injectable()
export class AttendanceRepository {
  async findByUser(userId: number): Promise<Attendance[]> {
    return inMemoryStore.attendance.filter((a) => a.userId === userId);
  }

  async findByUserAndDate(
    userId: number,
    date: string,
  ): Promise<Attendance | undefined> {
    const records = inMemoryStore.attendance.filter(
      (a) => a.userId === userId && a.date === date,
    );
    return records.length > 0 ? records[records.length - 1] : undefined;
  }

  async findByUserAndFarmer(
    userId: number,
    farmerId: number,
    date: string,
  ): Promise<Attendance | undefined> {
    const records = inMemoryStore.attendance.filter(
      (a) =>
        a.userId === userId &&
        a.date === date &&
        Number(a.farmerId) === Number(farmerId),
    );
    return records.length > 0 ? records[records.length - 1] : undefined;
  }

  /** Today's open session: checked in (pending or accepted) and not yet checked out. */
  async findActiveByUser(userId: number): Promise<Attendance | undefined> {
    const today = new Date().toISOString().split("T")[0];
    const records = inMemoryStore.attendance.filter(
      (a) =>
        a.userId === userId &&
        a.date === today &&
        (a.status === "pending_checkin" || a.status === "present"),
    );
    return records.length > 0 ? records[records.length - 1] : undefined;
  }

  async checkIn(dto: MarkAttendanceDto, userId?: number): Promise<Attendance> {
    const targetUserId = userId || dto.userId;
    const date = dto.date || new Date().toISOString().split("T")[0];

    // Prevent duplicate active check-in for same day+farmer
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

    // Also check if there's any active (non-approved, non-rejected) record for today
    const activeRecord = await this.findActiveByUser(targetUserId);
    if (activeRecord) {
      return activeRecord;
    }

    const id = getNextId("attendance");
    const farmer: any = dto.farmerId
      ? (inMemoryStore.users || []).find(
          (u: any) => Number(u.id) === Number(dto.farmerId),
        )
      : null;
    const locationVerification = evaluateAttendanceLocation(
      farmer?.attendanceLocation || null,
      dto.location,
      dto.locationError,
    );
    const attendance: any = {
      id,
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
      createdAt: new Date(),
    };
    inMemoryStore.attendance.push(attendance);
    await saveStore();
    return attendance;
  }

  async checkOut(userId: number): Promise<Attendance> {
    const today = new Date().toISOString().split("T")[0];

    // Find the active attendance record (pending_checkin or present)
    const index = inMemoryStore.attendance.findLastIndex(
      (a) =>
        a.userId === userId &&
        a.date === today &&
        (a.status === "pending_checkin" || a.status === "present"),
    );
    if (index === -1)
      throw new NotFoundException(
        "No active attendance record found. Please check in first.",
      );

    const record = inMemoryStore.attendance[index];

    // Must be accepted (present) before checkout
    if (record.status === "pending_checkin") {
      throw new BadRequestException(
        "Cannot check out while check-in is still pending farmer approval.",
      );
    }

    // Prevent double checkout
    if (record.checkOut) {
      throw new BadRequestException(
        "Already checked out for this session.",
      );
    }

    record.checkOut = new Date().toTimeString().split(" ")[0];
    record.status = "pending_checkout";
    await saveStore();
    return record;
  }

  async approve(
    attendanceId: number,
    farmerId: number,
  ): Promise<Attendance> {
    const index = inMemoryStore.attendance.findIndex(
      (a) => a.id === attendanceId,
    );
    if (index === -1) throw new NotFoundException("Attendance not found");

    const record = inMemoryStore.attendance[index];

    // Verify farmer ownership
    if (record.farmerId && Number(record.farmerId) !== Number(farmerId)) {
      throw new ForbiddenException(
        "You can only approve attendance for your own workers.",
      );
    }

    // Prevent double-approval
    if (record.status === "present" || record.status === "approved") {
      throw new BadRequestException("Attendance already approved.");
    }

    if (record.status === "rejected") {
      throw new BadRequestException(
        "Cannot approve a rejected attendance record.",
      );
    }

    if (record.status === "pending_checkin") {
      // Farmer accepts the check-in → mark as present, add 8 hours
      record.status = "present";
      record.hoursWorked = 8;
    } else if (record.status === "pending_checkout") {
      // Farmer approves the checkout → mark as approved
      record.status = "approved";
    }

    await saveStore();
    return record;
  }

  async reject(
    attendanceId: number,
    farmerId: number,
  ): Promise<Attendance> {
    const index = inMemoryStore.attendance.findIndex(
      (a) => a.id === attendanceId,
    );
    if (index === -1) throw new NotFoundException("Attendance not found");

    const record = inMemoryStore.attendance[index];

    // Verify farmer ownership
    if (record.farmerId && Number(record.farmerId) !== Number(farmerId)) {
      throw new ForbiddenException(
        "You can only reject attendance for your own workers.",
      );
    }

    // Can only reject pending records
    if (record.status !== "pending_checkin" && record.status !== "pending_checkout") {
      throw new BadRequestException(
        "Can only reject pending attendance records.",
      );
    }

    record.status = "rejected";
    record.hoursWorked = 0;
    await saveStore();
    return record;
  }

  async findByFarmerAndWorker(
    farmerId: number,
    workerId: number,
  ): Promise<Attendance[]> {
    return inMemoryStore.attendance.filter(
      (a) =>
        Number(a.farmerId) === Number(farmerId) &&
        Number(a.userId) === Number(workerId),
    );
  }

  async findByFarmer(farmerId: number): Promise<Attendance[]> {
    return inMemoryStore.attendance.filter(
      (a) => Number(a.farmerId) === Number(farmerId),
    );
  }

  async update(id: number, dto: MarkAttendanceDto): Promise<Attendance> {
    const index = inMemoryStore.attendance.findIndex((a) => a.id === id);
    if (index === -1) throw new NotFoundException("Attendance not found");

    if (dto.userId) inMemoryStore.attendance[index].userId = dto.userId;
    if (dto.date) inMemoryStore.attendance[index].date = dto.date;
    if (dto.farmerId) inMemoryStore.attendance[index].farmerId = dto.farmerId;
    await saveStore();
    return inMemoryStore.attendance[index];
  }

  async findByDate(date: string): Promise<Attendance[]> {
    return inMemoryStore.attendance.filter((a) => a.date === date);
  }
}
