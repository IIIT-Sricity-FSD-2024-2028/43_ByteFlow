import { Injectable } from "@nestjs/common";
import { User } from "./entities/user.entity";
import { CreateUserDto } from "./dto/create-user.dto";
import { UpdateUserDto } from "./dto/update-user.dto";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";

@Injectable()
export class UsersRepository {
  private UserRole = {
    SUPERUSER: 'Superuser',
    SUPERVISOR: 'Supervisor',
    FARMER: 'Farmer',
    WORKER: 'Worker',
  };

  async findAll(): Promise<User[]> {
    return [...inMemoryStore.users];
  }

  async findById(id: number): Promise<User | null> {
    return inMemoryStore.users.find(u => u.id === id) || null;
  }

  async findByRole(role: string): Promise<User[]> {
    return inMemoryStore.users.filter(u => u.role === role);
  }

  async findBySupervisor(supervisorId: number): Promise<User[]> {
    return inMemoryStore.users.filter(u => 
      u.role === this.UserRole.FARMER && u.assignedSupervisorId === supervisorId
    );
  }

  async search(query: string): Promise<User[]> {
    const q = query.toLowerCase();
    return inMemoryStore.users.filter(u =>
      u.name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.phone?.includes(q)
    );
  }

  async create(dto: CreateUserDto, createdBy?: number): Promise<User> {
    const id = getNextId('users');
    const user: any = {
      id,
      name: `${dto.firstName} ${dto.lastName}`,
      firstName: dto.firstName,
      lastName: dto.lastName,
      phone: dto.phone,
      email: dto.email,
      role: dto.role,
      field: dto.field,
      status: "active",
      attendance: 0,
      tasks: 0,
      joinedDate: new Date().toISOString().split("T")[0],
      createdBy: createdBy || null,
      createdAt: new Date(),
    };
    inMemoryStore.users.push(user);
    await saveStore();
    return user;
  }

  async update(id: number, dto: UpdateUserDto): Promise<User> {
    const index = inMemoryStore.users.findIndex(u => u.id === id);
    if (index === -1) throw new Error(`User #${id} not found`);

    const user = inMemoryStore.users[index];
    const updateData: any = { ...dto };
    if (dto.firstName && dto.lastName) {
      updateData.name = `${dto.firstName} ${dto.lastName}`;
    }

    inMemoryStore.users[index] = { ...user, ...updateData };
    await saveStore();
    return inMemoryStore.users[index];
  }

  async delete(id: number): Promise<boolean> {
    const index = inMemoryStore.users.findIndex(u => u.id === id);
    if (index === -1) return false;
    inMemoryStore.users.splice(index, 1);
    await saveStore();
    return true;
  }

  async getNextId(): Promise<number> {
    return inMemoryStore.idCounters.users + 1;
  }
}
