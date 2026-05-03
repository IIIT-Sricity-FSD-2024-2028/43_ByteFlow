import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Inject,
  forwardRef,
} from "@nestjs/common";
import { UsersRepository } from "./users.repository";
import { User, UserRole } from "./entities/user.entity";
import { CreateUserDto } from "./dto/create-user.dto";
import { UpdateUserDto } from "./dto/update-user.dto";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { CropsService } from "../crops/crops.service";
import { TasksService } from "../tasks/tasks.service";
import { IssuesService } from "../issues/issues.service";

function normalizeUserInput(user: Partial<CreateUserDto | UpdateUserDto>): any {
  const normalized = { ...user };

  if (user.name && !user.firstName && !user.lastName) {
    const parts = user.name.split(" ");
    normalized.firstName = parts[0];
    normalized.lastName = parts.slice(1).join(" ") || parts[0];
  } else if (user.firstName && user.lastName && !user.name) {
    normalized.name = `${user.firstName} ${user.lastName}`;
  }

  if (user.phoneNumber && !user.phone) {
    normalized.phone = user.phoneNumber;
  } else if (user.phone && !user.phoneNumber) {
    normalized.phoneNumber = user.phone;
  }

  if (user.field && !user.assignedLocation) {
    normalized.assignedLocation = user.field;
  } else if (user.assignedLocation && !user.field) {
    normalized.field = user.assignedLocation;
  }

  return normalized;
}

@Injectable()
export class UsersService {
  constructor(
    private readonly usersRepository: UsersRepository,
    @Inject(forwardRef(() => BroadcastGateway))
    private readonly broadcastGateway: BroadcastGateway,
    @Inject(forwardRef(() => CropsService))
    private readonly cropsService: CropsService,
    @Inject(forwardRef(() => TasksService))
    private readonly tasksService: TasksService,
    @Inject(forwardRef(() => IssuesService))
    private readonly issuesService: IssuesService,
  ) {}

  async createUser(dto: CreateUserDto, createdBy?: number): Promise<User> {
    const normalizedDto = normalizeUserInput(dto);
    const user = await this.usersRepository.create(normalizedDto, createdBy);
    this.broadcastGateway.broadcastUserChange("created", user);
    return user;
  }

  async getAllUsers(userId?: number, role?: UserRole): Promise<User[]> {
    // If no userId and no role provided, return all users (needed for auth validation)
    if (!userId && !role) {
      return this.usersRepository.findAllUnfiltered();
    }
    return this.usersRepository.findAll(userId, role);
  }

  async getUserById(id: number): Promise<User> {
    const user = await this.usersRepository.findById(id);
    if (!user) throw new NotFoundException(`User #${id} not found`);
    return user;
  }

  async getUsersByRole(
    role: UserRole,
    userId?: number,
    roleType?: UserRole,
  ): Promise<User[]> {
    return this.usersRepository.findByRole(role, userId, roleType);
  }

  async searchUsers(query: string): Promise<User[]> {
    return this.usersRepository.search(query);
  }

  async updateUser(
    id: number,
    dto: UpdateUserDto,
    updatedBy?: number,
  ): Promise<User> {
    const normalizedDto = normalizeUserInput(dto);
    const user = await this.usersRepository.update(id, normalizedDto);
    this.broadcastGateway.broadcastUserChange("updated", user);
    return user;
  }

  async deleteUser(id: number, deletedBy?: number): Promise<boolean> {
    const user = await this.usersRepository.findById(id);
    if (!user) throw new NotFoundException(`User #${id} not found`);
    if (user.createdBy && user.createdBy !== deletedBy) {
      throw new ForbiddenException("You can only delete workers you created");
    }
    const result = await this.usersRepository.delete(id);
    if (result) {
      this.broadcastGateway.broadcastUserChange("deleted", { id });
    }
    return result;
  }

  async getFarmersOverviewForSupervisor(supervisorId?: number): Promise<any> {
    let farmers: User[];

    if (supervisorId) {
      farmers = await this.usersRepository.findBySupervisor(supervisorId);
    } else {
      farmers = await this.usersRepository.findByRole(UserRole.FARMER);
    }

    const farmerIds = farmers.map((f) => f.id);

    const allCrops = await this.cropsService.getAllCrops();
    const allTasks = await this.tasksService.getAllTasks();
    const issues = await this.issuesService.getAll();

    const crops = allCrops.filter((c) => farmerIds.includes(c.createdBy));
    const tasks = allTasks.filter((t) => farmerIds.includes(t.createdBy));

    const activeCrops = crops.filter(
      (c) => c.status === "growing" || c.status === "sown",
    ).length;
    const activeTasks = tasks.filter(
      (t) => t.status === "in-progress" || t.status === "pending",
    ).length;
    const pendingIssues = issues.filter(
      (i) =>
        farmerIds.includes(i.reporterId) &&
        (i.status === "open" || i.status === "in-progress"),
    ).length;

    return {
      totalFarmers: farmers.length,
      activeCrops,
      activeTasks,
      pendingIssues,
      farmers: farmers.map((f) => ({
        id: f.id,
        name: f.name,
        field: f.field,
        status: f.status,
        assignedSupervisorId: f.assignedSupervisorId,
        cropsCount: crops.filter((c) => c.createdBy === f.id).length,
        tasksCount: tasks.filter((t) => t.createdBy === f.id).length,
      })),
    };
  }

  async getFarmersBySupervisor(supervisorId: number): Promise<User[]> {
    return this.usersRepository.findBySupervisor(supervisorId);
  }
}
