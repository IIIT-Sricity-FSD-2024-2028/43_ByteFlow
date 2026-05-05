import { Injectable, NotFoundException } from "@nestjs/common";
import { Attendance } from "./entities/attendance.entity";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";

export interface MarkAttendanceDto {
  userId: number;
  date?: string;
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

  async checkIn(dto: MarkAttendanceDto, userId?: number): Promise<Attendance> {
    const targetUserId = userId || dto.userId;
    const date = dto.date || new Date().toISOString().split("T")[0];
    const existing = await this.findByUserAndDate(targetUserId, date);
    
    // If there is an active shift (not yet fully checked out and approved), return it
    if (existing && !(existing.status === "approved" && existing.checkOut)) {
      return existing;
    }

    const id = getNextId("attendance");
    const attendance: any = {
      id,
      userId: targetUserId,
      date,
      checkIn: new Date().toTimeString().split(" ")[0],
      status: "pending_checkin",
      createdAt: new Date(),
    };
    inMemoryStore.attendance.push(attendance);
    await saveStore();
    return attendance;
  }

  async checkOut(userId: number): Promise<Attendance> {
    const today = new Date().toISOString().split("T")[0];
    const index = inMemoryStore.attendance.findLastIndex(
      (a) => a.userId === userId && a.date === today,
    );
    if (index === -1) throw new NotFoundException("Attendance not found");

    inMemoryStore.attendance[index].checkOut = new Date()
      .toTimeString()
      .split(" ")[0];
    inMemoryStore.attendance[index].status = "pending_checkout";
    await saveStore();
    return inMemoryStore.attendance[index];
  }

  async approve(userId: number): Promise<Attendance> {
    const today = new Date().toISOString().split("T")[0];
    const index = inMemoryStore.attendance.findLastIndex(
      (a) => a.userId === userId && a.date === today,
    );
    if (index === -1) throw new NotFoundException("Attendance not found");

    if (inMemoryStore.attendance[index].status === "pending_checkin") {
      inMemoryStore.attendance[index].status = "present";
    } else if (inMemoryStore.attendance[index].status === "pending_checkout") {
      inMemoryStore.attendance[index].status = "approved";
    } else {
      inMemoryStore.attendance[index].status = "approved";
    }

    await saveStore();
    return inMemoryStore.attendance[index];
  }

  async update(id: number, dto: MarkAttendanceDto): Promise<Attendance> {
    const index = inMemoryStore.attendance.findIndex((a) => a.id === id);
    if (index === -1) throw new NotFoundException("Attendance not found");

    if (dto.userId) inMemoryStore.attendance[index].userId = dto.userId;
    if (dto.date) inMemoryStore.attendance[index].date = dto.date;
    await saveStore();
    return inMemoryStore.attendance[index];
  }

  async findByDate(date: string): Promise<Attendance[]> {
    return inMemoryStore.attendance.filter((a) => a.date === date);
  }
}
