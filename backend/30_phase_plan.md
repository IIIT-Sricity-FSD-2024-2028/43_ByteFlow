# 30-Phase Implementation Plan

## ByteFlow Farm Management Backend - Review 4

**Project**: ByteFlow Farm Operations & Activity Management Platform  
**Technology**: NestJS, TypeScript, In-Memory Data  
**Total Phases**: 30

---

## Phase 1: Project Initialization & Configuration

### Tasks in This Phase

1. **Create package.json** with all NestJS dependencies
   - Core: @nestjs/core, @nestjs/common, @nestjs/platform-express
   - Validation: class-validator, class-transformer
   - Documentation: @nestjs/swagger, swagger-ui-express
   - Testing: jest, @nestjs/testing, ts-jest
   - Dev: typescript, @nestjs/cli, @types/node

2. **Create tsconfig.json**
   - Target: ES2021
   - Experimental decorators enabled
   - Strict mode enabled
   - Output directory: dist/

3. **Create nest-cli.json**
   - Source root: src/
   - Collection: @nestjs/schematics

4. **Create .gitignore**
   - Ignore: node_modules/, dist/, .env

5. **Install dependencies**
   ```bash
   npm install
   ```

### Deliverables
- Working package.json with all dependencies
- TypeScript configuration
- NestJS CLI configuration

### Duration Estimate
15-20 minutes

---

## Phase 2: Core Application Bootstrap

### Tasks in This Phase

1. **Create src/main.ts**
   - Bootstrap NestJS application
   - Enable CORS for frontend (origin: http://localhost:*, credentials: true)
   - Set global prefix: /api
   - Apply ValidationPipe (transform: true, whitelist: true)
   - Mount Swagger at /api/docs
   - Listen on PORT from environment (default: 3000)

2. **Create src/app.module.ts**
   - Import all feature modules
   - Configure global pipes
   - Configure global filters (ValidationExceptionFilter)
   - Configure global interceptors (ResponseInterceptor)

### Deliverables
- Working application entry point
- API server running at http://localhost:3000/api

### Verification
- Access http://localhost:3000/api - returns 404 (root)
- Access http://localhost:3000/api/docs - shows Swagger UI

### Duration Estimate
20-25 minutes

---

## Phase 3: Common Enums Definition

### Tasks in This Phase

1. **Create src/common/enums/role.enum.ts**
   ```typescript
   export enum UserRole {
     SUPERUSER = 'Superuser',
     SUPERVISOR = 'Supervisor',
     FARMER = 'Farmer',
     WORKER = 'Worker'
   }
   ```

2. **Create src/common/enums/task-status.enum.ts**
   ```typescript
   export enum TaskStatus {
     PENDING = 'pending',
     IN_PROGRESS = 'in-progress',
     COMPLETED = 'completed',
     CANCELLED = 'cancelled'
   }
   
   export enum TaskPriority {
     LOW = 'low',
     MEDIUM = 'medium',
     HIGH = 'high'
   }
   ```

3. **Create src/common/enums/crop-status.enum.ts**
   ```typescript
   export enum CropStatus {
     PLANNED = 'planned',
     SOWN = 'sown',
     GROWING = 'growing',
     READY = 'ready',
     HARVESTED = 'harvested'
   }
   
   export enum CropSeason {
     KHARIF = 'Kharif',
     RABI = 'Rabi',
     ZAID = 'Zaid'
   }
   ```

4. **Create src/common/enums/issue-status.enum.ts**
   ```typescript
   export enum IssueStatus {
     OPEN = 'open',
     IN_PROGRESS = 'in-progress',
     RESOLVED = 'resolved',
     CLOSED = 'closed'
   }
   
   export enum IssuePriority {
     LOW = 'Low',
     MEDIUM = 'Medium',
     HIGH = 'High'
   }
   
   export enum IssueCategory {
     EQUIPMENT = 'equipment',
     INFRASTRUCTURE = 'infrastructure',
     WATER = 'water',
     RESOURCES = 'resources',
     CROP = 'crop',
     OTHER = 'other'
   }
   ```

5. **Create src/common/enums/resource-type.enum.ts**
   ```typescript
   export enum ResourceType {
     SEEDS = 'seeds',
     FERTILIZER = 'fertilizer',
     PESTICIDE = 'pesticide',
     EQUIPMENT = 'equipment',
     WATER = 'water',
     OTHER = 'other'
   }
   ```

6. **Create src/common/enums/leave-type.enum.ts**
   ```typescript
   export enum LeaveType {
     SICK = 'sick',
     CASUAL = 'casual',
     PAID = 'paid',
     UNPAID = 'unpaid'
   }
   ```

### Deliverables
- All enums exported from common/enums/index.ts
- TypeScript type safety for all entities

### Duration Estimate
15-20 minutes

---

## Phase 4: Role-Based Access Control (RBAC) - Decorator

### Tasks in This Phase

1. **Create src/common/decorators/roles.decorator.ts**
   - Define custom metadata key: 'roles'
   - Create @Roles() decorator function
   - Accept variadic role arguments
   - Use SetMetadata from @nestjs/common

2. **Export decorator from common module**
   - Create src/common/common.module.ts
   - Export RolesDecorator

### Code Structure
```typescript
import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
```

### Deliverables
- @Roles() decorator functional
- Available for use on controllers

### Duration Estimate
10-15 minutes

---

## Phase 5: Role-Based Access Control (RBAC) - Guard

### Tasks in This Phase

1. **Create src/common/guards/roles.guard.ts**
   - Inject Reflector from @nestjs/common
   - Extract roles from @Roles() metadata
   - Extract role from request header: x-role
   - Implement canActivate() logic
   - Return 401 if no role header
   - Return 403 if role not in allowed roles

2. **Add guard to src/common/common.module.ts**

### Guard Logic Flow
```
1. Get allowed roles from @Roles() decorator
2. Get user role from request.headers['x-role']
3. If no x-role header → 401 Unauthorized
4. If user role not in allowed roles → 403 Forbidden
5. Otherwise → allow access
```

### Deliverables
- RolesGuard functional
- RBAC enforced on all protected routes

### Duration Estimate
15-20 minutes

---

## Phase 6: Response Interceptor

### Tasks in This Phase

1. **Create src/common/interceptors/response.interceptor.ts**
   - Implement NestInterceptor interface
   - Transform all responses to standard format
   - Wrap data in: { success: boolean, data: any, message?: string }
   - Set default success: true

2. **Apply globally in app.module.ts**
   - Use APP_INTERCEPTOR constant
   - Apply to all routes

### Response Format
```typescript
// Success (200/201)
{
  "success": true,
  "data": <actual data>,
  "message": "Operation successful"
}

// Error (400/401/403/404)
{
  "success": false,
  "data": null,
  "message": "Error description"
}
```

### Deliverables
- Consistent response format across all endpoints
- Error responses properly formatted

### Duration Estimate
10-15 minutes

---

## Phase 7: Validation Exception Filter

### Tasks in This Phase

1. **Create src/common/filters/validation-exception.filter.ts**
   - Extend ExceptionFilter
   - Catch ValidationException (class-validator)
   - Extract validation errors
   - Format as structured error array
   - Return 400 Bad Request

2. **Apply globally in app.module.ts**
   - Use APP_FILTER constant

### Error Response Format
```typescript
{
  "success": false,
  "data": null,
  "message": "Validation failed",
  "errors": [
    { "field": "email", "message": "Invalid email format" },
    { "field": "phone", "message": "Phone must be 10-15 digits" }
  ]
}
```

### Deliverables
- Validation errors returned with clear field messages
- 400 status for all validation failures

### Duration Estimate
15-20 minutes

---

## Phase 8: Users Module - Entity & Repository

### Tasks in This Phase

1. **Create src/users/entities/user.entity.ts**
   - Define User interface
   - Fields: id, name, firstName, lastName, email, phone, role, field, status, attendance, tasks, joinedDate, createdAt, updatedAt

2. **Create src/users/users.repository.ts**
   - Store data in Map<number, User>
   - Implement CRUD methods:
     - findAll(): User[]
     - findById(id: number): User | undefined
     - findByEmail(email: string): User | undefined
     - findByRole(role: UserRole): User[]
     - search(query: string): User[]
     - create(data: CreateUserDTO): User
     - update(id: number, data: UpdateUserDTO): User
     - delete(id: number): boolean
     - getNextId(): number

3. **Initialize with seed data**
   - 3 Superusers, 5 Supervisors, 10 Farmers, 20 Workers

### Entity Fields
| Field | Type | Required |
|-------|------|----------|
| id | number | Yes |
| name | string | Yes |
| firstName | string | Yes |
| lastName | string | Yes |
| phone | string | Yes |
| email | string | No |
| role | UserRole | Yes |
| field | string | No |
| status | string | Yes |
| attendance | number | No |
| tasks | number | No |
| joinedDate | string | No |

### Deliverables
- User entity interface
- Working in-memory repository with CRUD

### Duration Estimate
25-30 minutes

---

## Phase 9: Users Module - DTOs

### Tasks in This Phase

1. **Create src/users/dto/create-user.dto.ts**
   - firstName: @IsString(), @IsNotEmpty(), @MinLength(2)
   - lastName: @IsString(), @IsNotEmpty(), @MinLength(2)
   - phone: @IsString(), custom phone validator (10-15 digits)
   - email: @IsEmail(), @IsOptional()
   - role: @IsEnum(UserRole), @IsNotEmpty()
   - field: @IsString(), @IsOptional()

2. **Create src/users/dto/update-user.dto.ts**
   - All fields optional (@IsOptional())
   - Same validation as create DTO but nullable

3. **Create DTO index file**
   - Export all User DTOs

### Validation Decorators Used
- @IsString() - Must be string
- @IsNotEmpty() - Required field
- @MinLength(n) - Minimum length
- @IsEmail() - Valid email format
- @IsEnum() - Allowed enum value
- @IsOptional() - Field is optional
- Custom: @Matches(/^\d{10,15}$/) - Phone validation

### Deliverables
- Validated CreateUserDTO
- Validated UpdateUserDTO

### Duration Estimate
15-20 minutes

---

## Phase 10: Users Module - Service & Controller

### Tasks in This Phase

1. **Create src/users/users.service.ts**
   - Inject UsersRepository
   - Implement business logic:
     - createUser(dto: CreateUserDTO): User
     - getAllUsers(): User[]
     - getUserById(id: number): User
     - updateUser(id: number, dto: UpdateUserDTO): User
     - deleteUser(id: number): boolean
     - getUsersByRole(role: UserRole): User[]
     - searchUsers(query: string): User[]

2. **Create src/users/users.controller.ts**
   - Define REST endpoints:
     - GET /users - Get all users
     - GET /users/:id - Get user by ID
     - GET /users/role/:role - Get by role
     - GET /users/search - Search users
     - POST /users - Create user (SUPERUSER, SUPERVISOR)
     - PUT /users/:id - Update user (SUPERUSER, SUPERVISOR)
     - DELETE /users/:id - Delete user (SUPERUSER)

3. **Apply @Roles() decorator to each endpoint**

4. **Create src/users/users.module.ts**
   - Import UsersService, UsersController

### Endpoint Access Matrix
| Endpoint | Method | Allowed Roles |
|----------|--------|---------------|
| /users | GET | All |
| /users/:id | GET | All |
| /users/role/:role | GET | All |
| /users/search | GET | All |
| /users | POST | Superuser, Supervisor |
| /users/:id | PUT | Superuser, Supervisor |
| /users/:id | DELETE | Superuser |

### Deliverables
- Complete Users API
- RBAC enforced

### Duration Estimate
20-25 minutes

---

## Phase 11: Tasks Module - Entity & Repository

### Tasks in This Phase

1. **Create src/tasks/entities/task.entity.ts**
   - Define Task interface
   - Fields: id, title, description, detailedDescription, status, priority, deadline, deadlineTime, location, fieldSize, distance, duration, assignedWorkers, currentWorkers, totalWorkers, equipment, createdBy, createdAt, updatedAt

2. **Create src/tasks/tasks.repository.ts**
   - Store in Map<number, Task>
   - CRUD methods:
     - findAll(): Task[]
     - findById(id: number): Task | undefined
     - findByStatus(status: TaskStatus): Task[]
     - findByPriority(priority: TaskPriority): Task[]
     - findByCreator(userId: number): Task[]
     - findByAssignee(workerId: number): Task[]
     - create(data: CreateTaskDTO): Task
     - update(id: number, data: UpdateTaskDTO): Task
     - delete(id: number): boolean
     - assignWorker(taskId, workerId): Task
     - unassignWorker(taskId, workerId): Task

### Entity Fields
| Field | Type | Required |
|-------|------|----------|
| id | number | Yes |
| title | string | Yes |
| description | string | No |
| detailedDescription | string | No |
| status | TaskStatus | Yes |
| priority | TaskPriority | Yes |
| deadline | string | No |
| deadlineTime | string | No |
| location | string | No |
| fieldSize | string | No |
| distance | string | No |
| duration | string | No |
| assignedWorkers | string[] | No |
| currentWorkers | number | No |
| totalWorkers | number | No |
| equipment | string[] | No |
| createdBy | number | Yes |

### Deliverables
- Task entity interface
- Working in-memory repository

### Duration Estimate
25-30 minutes

---

## Phase 12: Tasks Module - DTOs

### Tasks in This Phase

1. **Create src/tasks/dto/create-task.dto.ts**
   - title: @IsString(), @IsNotEmpty()
   - description: @IsOptional(), @IsString()
   - detailedDescription: @IsOptional()
   - priority: @IsEnum(TaskPriority), @IsNotEmpty()
   - deadline: @IsOptional(), @IsString()
   - deadlineTime: @IsOptional()
   - location: @IsOptional()
   - fieldSize: @IsOptional()
   - distance: @IsOptional()
   - duration: @IsOptional()
   - currentWorkers: @IsOptional(), @IsNumber()
   - totalWorkers: @IsOptional(), @IsNumber()
   - equipment: @IsOptional(), @IsArray()

2. **Create src/tasks/dto/update-task.dto.ts**
   - All fields optional

3. **Create DTO index file**

### Deliverables
- Validated CreateTaskDTO
- Validated UpdateTaskDTO

### Duration Estimate
15-20 minutes

---

## Phase 13: Tasks Module - Service & Controller

### Tasks in This Phase

1. **Create src/tasks/tasks.service.ts**
   - Inject TasksRepository
   - Business logic:
     - createTask(dto: CreateTaskDTO, creatorId: number): Task
     - getAllTasks(): Task[]
     - getTaskById(id: number): Task
     - updateTask(id: number, dto: UpdateTaskDTO): Task
     - deleteTask(id: number): boolean
     - getTasksByStatus(status: TaskStatus): Task[]
     - getTasksByPriority(priority: TaskPriority): Task[]
     - getWorkerTasks(workerId: number): Task[]
     - updateTaskStatus(id: number, status: TaskStatus): Task

2. **Create src/tasks/tasks.controller.ts**
   - REST endpoints:
     - GET /tasks - Get all
     - GET /tasks/:id - Get by ID
     - GET /tasks/status/:status - Get by status
     - GET /tasks/priority/:priority - Get by priority
     - GET /tasks/worker/:workerId - Get worker's tasks
     - POST /tasks - Create task (SUPERUSER, SUPERVISOR, FARMER)
     - PUT /tasks/:id - Update task (SUPERUSER, SUPERVISOR, FARMER)
     - PATCH /tasks/:id/status - Update status (WORKER, SUPERVISOR, FARMER)
     - DELETE /tasks/:id - Delete (SUPERUSER, SUPERVISOR)

3. **Create src/tasks/tasks.module.ts**

### Deliverables
- Complete Tasks API
- Worker status update via PATCH

### Duration Estimate
20-25 minutes

---

## Phase 14: Crops Module - Entity & Repository

### Tasks in This Phase

1. **Create src/crops/entities/crop.entity.ts**
   - Define Crop interface
   - Fields: id, name, area, field, season, sowingDate, harvestDate, status, health, createdBy, createdAt, updatedAt

2. **Create src/crops/crops.repository.ts**
   - Store in Map<number, Crop>
   - CRUD methods:
     - findAll(): Crop[]
     - findById(id: number): Crop | undefined
     - findByField(field: string): Crop[]
     - findBySeason(season: CropSeason): Crop[]
     - findByStatus(status: CropStatus): Crop[]
     - create(data: CreateCropDTO): Crop
     - update(id: number, data: UpdateCropDTO): Crop
     - delete(id: number): boolean

3. **Initialize with seed data**
   - Sample crops (Wheat, Rice, Corn, Tomatoes) from frontend

### Entity Fields
| Field | Type | Required |
|-------|------|----------|
| id | number | Yes |
| name | string | Yes |
| area | number | Yes |
| field | string | Yes |
| season | CropSeason | Yes |
| sowingDate | string | No |
| harvestDate | string | No |
| status | CropStatus | Yes |
| health | number | No |

### Deliverables
- Crop entity interface
- Working in-memory repository

### Duration Estimate
20-25 minutes

---

## Phase 15: Crops Module - DTO, Service & Controller

### Tasks in This Phase

1. **Create src/crops/dto/create-crop.dto.ts**
   - name: @IsString(), @IsNotEmpty()
   - area: @IsNumber(), @Min(0)
   - field: @IsString(), @IsNotEmpty()
   - season: @IsEnum(CropSeason), @IsNotEmpty()
   - sowingDate: @IsOptional()
   - harvestDate: @IsOptional()
   - status: @IsEnum(CropStatus), @IsNotEmpty()
   - health: @IsOptional(), @IsNumber(), @Min(0), @Max(100)

2. **Create src/crops/dto/update-crop.dto.ts**
   - All fields optional

3. **Create src/crops/crops.service.ts**
   - CRUD operations + filtering

4. **Create src/crops/crops.controller.ts**
   - GET /crops, /crops/:id, /crops/field/:field, /crops/season/:season, /crops/stats
   - POST /crops (SUPERUSER, SUPERVISOR, FARMER)
   - PUT /crops/:id (SUPERUSER, SUPERVISOR, FARMER)
   - DELETE /crops/:id (SUPERUSER)

5. **Create src/crops/crops.module.ts**

### Deliverables
- Complete Crops API

### Duration Estimate
20-25 minutes

---

## Phase 16: Resources Module - Entity & Repository

### Tasks in This Phase

1. **Create src/resources/entities/resource.entity.ts**
   - Define Resource interface
   - Fields: id, name, type, quantity, unit, threshold, location, notes, status, createdAt, updatedAt

2. **Create src/resources/resources.repository.ts**
   - Store in Map<number, Resource>
   - CRUD methods:
     - findAll(): Resource[]
     - findById(id: number): Resource | undefined
     - findByType(type: ResourceType): Resource[]
     - findLowStock(): Resource[]
     - create(data: CreateResourceDTO): Resource
     - update(id: number, data: UpdateResourceDTO): Resource
     - delete(id: number): boolean
     - adjustQuantity(id, qty): Resource

3. **Initialize with seed data**
   - Sample resources from frontend (seeds, fertilizers)

### Entity Fields
| Field | Type | Required |
|-------|------|----------|
| id | number | Yes |
| name | string | Yes |
| type | ResourceType | Yes |
| quantity | number | Yes |
| unit | string | Yes |
| threshold | number | Yes |
| location | string | No |
| notes | string | No |
| status | string | No |

### Deliverables
- Resource entity interface
- Low stock detection

### Duration Estimate
20-25 minutes

---

## Phase 17: Resources Module - DTO, Service & Controller

### Tasks in This Phase

1. **Create src/resources/dto/create-resource.dto.ts**
   - name: @IsString(), @IsNotEmpty()
   - type: @IsEnum(ResourceType), @IsNotEmpty()
   - quantity: @IsNumber(), @Min(0)
   - unit: @IsString(), @IsNotEmpty()
   - threshold: @IsNumber(), @Min(0)
   - location: @IsOptional()
   - notes: @IsOptional()

2. **Create src/resources/dto/update-resource.dto.ts**
   - All fields optional

3. **Create src/resources/resources.service.ts**
   - CRUD + getLowStockResources()

4. **Create src/resources/resources.controller.ts**
   - GET /resources, /resources/:id, /resources/type/:type, /resources/low-stock
   - POST /resources (SUPERUSER, SUPERVISOR, FARMER)
   - PUT /resources/:id (SUPERUSER, SUPERVISOR, FARMER)
   - DELETE /resources/:id (SUPERUSER)

5. **Create src/resources/resources.module.ts**

### Deliverables
- Complete Resources API
- Low stock alerts

### Duration Estimate
20-25 minutes

---

## Phase 18: Issues Module - Entity & Repository

### Tasks in This Phase

1. **Create src/issues/entities/issue.entity.ts**
   - Define Issue interface with IssueHistory
   - Fields: id, title, description, category, priority, status, location, reporterId, assigneeId, history[], createdAt, updatedAt

2. **Create src/issues/issues.repository.ts**
   - Store in Map<number, Issue>
   - CRUD methods:
     - findAll(): Issue[]
     - findById(id: number): Issue | undefined
     - findByStatus(status: IssueStatus): Issue[]
     - findByCategory(category: IssueCategory): Issue[]
     - findByReporter(reporterId: number): Issue[]
     - create(data: CreateIssueDTO): Issue
     - update(id: number, data: UpdateIssueDTO): Issue
     - delete(id: number): boolean
     - addHistory(id, action, user): Issue

3. **Initialize with seed data**
   - Sample issues from frontend (tractor, irrigation, water pressure, fertilizer)

### Entity Fields
| Field | Type | Required |
|-------|------|----------|
| id | number | Yes |
| title | string | Yes |
| description | string | Yes |
| category | IssueCategory | Yes |
| priority | IssuePriority | Yes |
| status | IssueStatus | Yes |
| location | string | No |
| reporterId | number | Yes |
| assigneeId | number | No |
| history | IssueHistory[] | No |

### Deliverables
- Issue entity with history tracking

### Duration Estimate
20-25 minutes

---

## Phase 19: Issues Module - DTO, Service & Controller

### Tasks in This Phase

1. **Create src/issues/dto/create-issue.dto.ts**
   - title: @IsString(), @IsNotEmpty()
   - description: @IsString(), @MinLength(20)
   - category: @IsEnum(IssueCategory), @IsNotEmpty()
   - priority: @IsEnum(IssuePriority), @IsNotEmpty()
   - location: @IsOptional()

2. **Create src/issues/dto/update-issue.dto.ts**
   - All fields optional

3. **Create src/issues/issues.service.ts**
   - CRUD + status updates + assignment

4. **Create src/issues/issues.controller.ts**
   - GET /issues, /issues/:id, /issues/status/:status, /issues/category/:category, /issues/stats
   - POST /issues (WORKER, SUPERVISOR, FARMER)
   - PUT /issues/:id (SUPERUSER, SUPERVISOR, FARMER)
   - PATCH /issues/:id/status (SUPERUSER, SUPERVISOR)
   - DELETE /issues/:id (SUPERUSER)

5. **Create src/issues/issues.module.ts**

### Deliverables
- Complete Issues API
- Status workflow (open → in-progress → resolved → closed)

### Duration Estimate
20-25 minutes

---

## Phase 20: Attendance Module - Entity & Repository

### Tasks in This Phase

1. **Create src/attendance/entities/attendance.entity.ts**
   - Define Attendance interface
   - Fields: id, userId, date, checkIn, checkOut, status, createdAt

2. **Create src/attendance/attendance.repository.ts**
   - Store in Map<number, Attendance>
   - Methods:
     - findAll(): Attendance[]
     - findByUser(userId: number): Attendance[]
     - findByUserAndDate(userId: number, date: string): Attendance | undefined
     - findByDateRange(startDate, endDate): Attendance[]
     - markAttendance(dto): Attendance
     - updateCheckOut(id, checkOut): Attendance

### Entity Fields
| Field | Type | Required |
|-------|------|----------|
| id | number | Yes |
| userId | number | Yes |
| date | string | Yes |
| checkIn | string | Yes |
| checkOut | string | No |
| status | string | Yes |

### Deliverables
- Attendance tracking entity

### Duration Estimate
20-25 minutes

---

## Phase 21: Attendance Module - DTO, Service & Controller

### Tasks in This Phase

1. **Create src/attendance/dto/mark-attendance.dto.ts**
   - userId: @IsNumber(), @IsNotEmpty()
   - date: @IsString(), @IsOptional() (default: today)

2. **Create src/attendance/dto/update-attendance.dto.ts**
   - checkOut: @IsString(), @IsOptional()

3. **Create src/attendance/attendance.service.ts**
   - checkIn(userId): Attendance
   - checkOut(attendanceId): Attendance
   - getAttendanceByUser(userId): Attendance[]
   - getAttendanceSummary(userId, month): AttendanceSummary

4. **Create src/attendance/attendance.controller.ts**
   - POST /attendance/check-in (WORKER)
   - POST /attendance/check-out (WORKER)
   - GET /attendance/:userId (ALL)
   - GET /attendance/:userId/month/:month (ALL)
   - GET /attendance/:userId/summary/:month (ALL)

5. **Create src/attendance/attendance.module.ts**

### Deliverables
- Check-in/check-out API
- Monthly summary

### Duration Estimate
20-25 minutes

---

## Phase 22: Wages Module - Entity & Repository

### Tasks in This Phase

1. **Create src/wages/entities/wage.entity.ts**
   - Define Wage interface
   - Fields: id, userId, month, hoursWorked, dailyRate, totalAmount, paymentStatus, paymentDate, createdAt

2. **Create src/wages/wages.repository.ts**
   - Store in Map<number, Wage>
   - Methods:
     - findAll(): Wage[]
     - findByUser(userId: number): Wage[]
     - findByMonth(month: string): Wage[]
     - findByUserAndMonth(userId, month): Wage | undefined
     - create(dto: CreateWageDTO): Wage
     - calculate(userId, hours, rate): Wage
     - markAsPaid(id): Wage

### Entity Fields
| Field | Type | Required |
|-------|------|----------|
| id | number | Yes |
| userId | number | Yes |
| month | string | Yes |
| hoursWorked | number | Yes |
| dailyRate | number | Yes |
| totalAmount | number | Yes |
| paymentStatus | string | Yes |
| paymentDate | string | No |

### Deliverables
- Wage calculation entity

### Duration Estimate
20-25 minutes

---

## Phase 23: Wages Module - DTO, Service & Controller

### Tasks in This Phase

1. **Create src/wages/dto/calculate-wage.dto.ts**
   - userId: @IsNumber(), @IsNotEmpty()
   - hoursWorked: @IsNumber(), @Min(0)
   - dailyRate: @IsNumber(), @Min(0)

2. **Create src/wages/dto/create-wage.dto.ts**
   - Similar to calculate but with month

3. **Create src/wages/wages.service.ts**
   - calculateWage(userId, hours, rate): Wage
   - processMonthlyWages(month): Wage[]
   - getWorkerWages(userId): Wage[]
   - getWageSummary(userId): WageSummary
   - markWageAsPaid(wageId): Wage

4. **Create src/wages/wages.controller.ts**
   - GET /wages/:userId (ALL)
   - GET /wages/:userId/month/:month (ALL)
   - GET /wages/:userId/summary (ALL)
   - POST /wages/calculate (SUPERUSER, FARMER)
   - POST /wages/process/:month (SUPERUSER, FARMER)
   - PATCH /wages/:id/paid (SUPERUSER, FARMER)

5. **Create src/wages/wages.module.ts**

### Deliverables
- Complete Wages API
- Monthly processing

### Duration Estimate
20-25 minutes

---

## Phase 24: Leaves Module - Entity & Repository

### Tasks in This Phase

1. **Create src/leaves/entities/leave.entity.ts**
   - Define Leave interface
   - Fields: id, userId, leaveType, startDate, endDate, totalDays, reason, status, approverId, approvedAt, createdAt

2. **Create src/leaves/leaves.repository.ts**
   - Store in Map<number, Leave>
   - Methods:
     - findAll(): Leave[]
     - findByUser(userId: number): Leave[]
     - findPending(): Leave[]
     - findByStatus(status: string): Leave[]
     - create(dto: ApplyLeaveDTO): Leave
     - update(id, dto): Leave
     - approve(id, approverId): Leave
     - reject(id, approverId): Leave

### Entity Fields
| Field | Type | Required |
|-------|------|----------|
| id | number | Yes |
| userId | number | Yes |
| leaveType | string | Yes |
| startDate | string | Yes |
| endDate | string | Yes |
| totalDays | number | Yes |
| reason | string | Yes |
| status | string | Yes |
| approverId | number | No |
| approvedAt | string | No |

### Deliverables
- Leave management entity

### Duration Estimate
20-25 minutes

---

## Phase 25: Leaves Module - DTO, Service & Controller

### Tasks in This Phase

1. **Create src/leaves/dto/apply-leave.dto.ts**
   - leaveType: @IsString(), @IsNotEmpty()
   - startDate: @IsString(), @IsNotEmpty()
   - endDate: @IsString(), @IsNotEmpty()
   - reason: @IsString(), @MinLength(10)

2. **Create src/leaves/dto/update-leave.dto.ts**
   - All fields optional

3. **Create src/leaves/leaves.service.ts**
   - applyLeave(dto): Leave
   - getUserLeaves(userId): Leave[]
   - getPendingLeaves(): Leave[]
   - approveLeave(id, approverId): Leave
   - rejectLeave(id, approverId): Leave

4. **Create src/leaves/leaves.controller.ts**
   - GET /leaves/:userId (ALL)
   - GET /leaves/pending (SUPERUSER, SUPERVISOR, FARMER)
   - POST /leaves (WORKER)
   - PATCH /leaves/:id/approve (SUPERUSER, SUPERVISOR, FARMER)
   - PATCH /leaves/:id/reject (SUPERUSER, SUPERVISOR, FARMER)
   - DELETE /leaves/:id (WORKER, SUPERUSER)

5. **Create src/leaves/leaves.module.ts**

### Deliverables
- Complete Leaves API
- Leave approval workflow

### Duration Estimate
20-25 minutes

---

## Phase 26: Swagger Documentation - Configuration

### Tasks in This Phase

1. **Configure Swagger in src/main.ts**
   ```typescript
   const config = new DocumentBuilder()
     .setTitle('ByteFlow Farm Management API')
     .setDescription(`
       Farm Operations & Activity Management Platform API Documentation
       
       ## Authentication
       This API uses role-based access control via headers.
       Include the following header with all requests:
       - x-role: Superuser | Supervisor | Farmer | Worker
       
       ## Response Format
       All responses follow standard format:
       { success: boolean, data: any, message?: string }
     `)
     .setVersion('1.0')
     .addApiKey({ 
       type: 'apiKey', 
       name: 'x-role', 
       in: 'header',
       description: 'User role for authorization (Superuser/Supervisor/Farmer/Worker)' 
     }, 'x-role')
     .addTag('Users', 'User management - Workers, Farmers, Supervisors')
     .addTag('Tasks', 'Task management - Assignment and tracking')
     .addTag('Crops', 'Crop planning and field management')
     .addTag('Resources', 'Resource and inventory management')
     .addTag('Issues', 'Issue reporting and tracking')
     .addTag('Attendance', 'Worker attendance tracking')
     .addTag('Wages', 'Worker wage calculation')
     .addTag('Leaves', 'Leave application and approval')
     .build();
   ```

2. **Create Swagger document**
   ```typescript
   const document = SwaggerModule.createDocument(app, config);
   SwaggerModule.setup('api/docs', app, document);
   ```

### Deliverables
- Swagger UI accessible at /api/docs
- API title, description, version

### Duration Estimate
15-20 minutes

---

## Phase 27: Swagger Documentation - Endpoint Annotations

### Tasks in This Phase

1. **Add Swagger decorators to Users endpoints**
   ```typescript
   @ApiOperation({ summary: 'Get all users' })
   @ApiResponse({ status: 200, description: 'Users retrieved successfully' })
   @ApiResponse({ status: 401, description: 'Role header missing' })
   @ApiBearerAuth('x-role')
   
   @ApiOperation({ summary: 'Create new user' })
   @ApiResponse({ status: 201, description: 'User created successfully' })
   @ApiResponse({ status: 400, description: 'Invalid input data' })
   @ApiResponse({ status: 403, description: 'Insufficient permissions' })
   ```

2. **Repeat for all controllers**
   - Tasks, Crops, Resources, Issues, Attendance, Wages, Leaves
   - Add request body schemas to POST/PUT endpoints
   - Add response schemas to all endpoints

3. **Document each endpoint with:**
   - @ApiOperation - Operation summary
   - @ApiResponse - All possible status codes
   - @ApiBody - Request body schema
   - @ApiBearerAuth - x-role header reference

### Deliverables
- Fully documented API
- Request/response schemas visible in Swagger UI

### Duration Estimate
30-40 minutes

---

## Phase 28: Frontend Integration - API Client

### Tasks in This Phase

1. **Create reusable API client utility**
   ```javascript
   // frontend/api-client.js
   const API_BASE_URL = 'http://localhost:3000/api';
   
   async function apiCall(endpoint, options = {}) {
     const role = localStorage.getItem('userRole') || 'Worker';
     
     const response = await fetch(`${API_BASE_URL}${endpoint}`, {
       ...options,
       headers: {
         'Content-Type': 'application/json',
         'x-role': role,
         ...options.headers
       }
     });
     
     const data = await response.json();
     
     if (!data.success) {
       throw new Error(data.message);
     }
     
     return data.data;
   }
   ```

2. **Create API service modules**
   - api/users.js - User API calls
   - api/tasks.js - Task API calls
   - api/crops.js - Crop API calls
   - api/resources.js - Resource API calls
   - api/issues.js - Issue API calls
   - api/attendance.js - Attendance API calls
   - api/wages.js - Wage API calls
   - api/leaves.js - Leave API calls

### Deliverables
- Reusable API client
- Service modules for each feature

### Duration Estimate
25-30 minutes

---

## Phase 29: Frontend Integration - Replace Mock Data

### Tasks in This Phase

1. **User Management Integration**
   - Replace localStorage.getItem('users_data') with API calls
   - Update fetch in main.js

2. **Add Worker Integration**
   - Replace POST to localStorage with POST to API

3. **Tasks Integration**
   - Replace task localStorage with Tasks API

4. **Crops Integration**
   - Replace crop localStorage with Crops API

5. **Resources Integration**
   - Replace resource localStorage with Resources API

6. **Issues Integration**
   - Replace issue localStorage with Issues API

7. **Attendance Integration**
   - Replace check-in/check-out with API calls

8. **Wages Integration**
   - Replace wage calculations with Wages API

### Integration Point Mapping
| Frontend Feature | Old (localStorage) | New (API) |
|-----------------|-------------------|-----------|
| User List | getUsers() | GET /users |
| Add Worker | POST localStorage | POST /users |
| Task List | getTasks() | GET /tasks |
| Crop List | getCrops() | GET /crops |
| Resource List | getResources() | GET /resources |
| Issue List | getIssues() | GET /issues |
| Check-in | localStorage | POST /attendance/check-in |

### Deliverables
- All mock data replaced with API calls
- CRUD operations backend-driven

### Duration Estimate
30-40 minutes

---

## Phase 30: Testing & Deployment

### Tasks in This Phase

1. **Unit Testing - Service Tests**
   - Create users.service.spec.ts
   - Create tasks.service.spec.ts
   - Create crops.service.spec.ts
   - Create resources.service.spec.ts
   - Create issues.service.spec.ts
   - Create attendance.service.spec.ts
   - Create wages.service.spec.ts
   - Create leaves.service.spec.ts

2. **Integration Testing**
   - Create users.e2e-spec.ts
   - Create tasks.e2e-spec.ts
   - Create rbac.e2e-spec.ts (test role authorization)

3. **Build for Production**
   ```bash
   npm run build
   ```

4. **Test Production Build**
   ```bash
   npm run start:prod
   ```

5. **Setup Environment Variables**
   - Create .env file with PORT=3000

### Test Coverage Targets
| Module | Target Coverage |
|--------|------------------|
| Users | 100% |
| Tasks | 100% |
| Crops | 100% |
| Resources | 100% |
| Issues | 100% |
| Attendance | 100% |
| Wages | 100% |
| Leaves | 100% |

### Deliverables
- Unit tests for all services
- E2E tests for critical flows
- Production-ready build

### Duration Estimate
45-60 minutes

---

## Summary: Phase Breakdown

| Phase | Component | Duration | Key Deliverables |
|-------|-----------|----------|-------------------|
| 1 | Project Init | 15-20 min | package.json, tsconfig |
| 2 | Core Bootstrap | 20-25 min | main.ts, app.module.ts |
| 3 | Enums | 15-20 min | All domain enums |
| 4 | RBAC Decorator | 10-15 min | @Roles() decorator |
| 5 | RBAC Guard | 15-20 min | RolesGuard |
| 6 | Response Interceptor | 10-15 min | Standard response format |
| 7 | Validation Filter | 15-20 min | Error handling |
| 8 | Users Entity/Repo | 25-30 min | User entity, repository |
| 9 | Users DTOs | 15-20 min | Validated user DTOs |
| 10 | Users Service/Controller | 20-25 min | Users API |
| 11 | Tasks Entity/Repo | 25-30 min | Task entity, repository |
| 12 | Tasks DTOs | 15-20 min | Validated task DTOs |
| 13 | Tasks Service/Controller | 20-25 min | Tasks API |
| 14 | Crops Entity/Repo | 20-25 min | Crop entity, repository |
| 15 | Crops DTO/Service/Controller | 20-25 min | Crops API |
| 16 | Resources Entity/Repo | 20-25 min | Resource entity, repository |
| 17 | Resources DTO/Service/Controller | 20-25 min | Resources API |
| 18 | Issues Entity/Repo | 20-25 min | Issue entity, repository |
| 19 | Issues DTO/Service/Controller | 20-25 min | Issues API |
| 20 | Attendance Entity/Repo | 20-25 min | Attendance entity |
| 21 | Attendance DTO/Service/Controller | 20-25 min | Attendance API |
| 22 | Wages Entity/Repo | 20-25 min | Wage entity |
| 23 | Wages DTO/Service/Controller | 20-25 min | Wages API |
| 24 | Leaves Entity/Repo | 20-25 min | Leave entity |
| 25 | Leaves DTO/Service/Controller | 20-25 min | Leaves API |
| 26 | Swagger Config | 15-20 min | Swagger setup |
| 27 | Swagger Annotations | 30-40 min | Full API docs |
| 28 | Frontend API Client | 25-30 min | API utilities |
| 29 | Frontend Integration | 30-40 min | Mock data replaced |
| 30 | Testing & Deployment | 45-60 min | Tests, build |

---

## Phase Dependencies

```
Phase 1-2:    Core Setup → Required for all
Phase 3-7:    Common Infrastructure → Required for all modules
Phase 8-10:   Users Module → Others may depend on users
Phase 11-13: Tasks Module → Independent
Phase 14-15: Crops Module → Independent
Phase 16-17: Resources Module → Independent
Phase 18-19: Issues Module → Independent
Phase 20-21: Attendance Module → Depends on Users
Phase 22-23: Wages Module → May depend on Attendance
Phase 24-25: Leaves Module → Depends on Users
Phase 26-27: Swagger → After all modules
Phase 28-29: Frontend Integration → After all modules
Phase 30:    Testing & Deployment → Final
```

---

**Total Estimated Time**: 10-12 hours (30 phases × ~20-25 min average)

---

**Document Version**: 1.0  
**Created**: 2026-04-24  
**Based On**: plan.md, Review 4 Requirements, Project Structure