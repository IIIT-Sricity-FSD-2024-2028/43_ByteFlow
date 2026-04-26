# Backend Development Plan - ByteFlow Farm Management Platform

## Review 4 Implementation Roadmap

**Project**: ByteFlow Farm Operations & Activity Management Platform  
**Technology Stack**: NestJS, TypeScript, In-Memory Data Management  
**Target**: Replace all mock data with backend REST APIs, implement RBAC, Swagger documentation

---

## Table of Contents

1. [Project Overview & Architecture](#1-project-overview--architecture)
2. [Module Breakdown & Implementation Order](#2-module-breakdown--implementation-order)
3. [Core Infrastructure Setup](#3-core-infrastructure-setup)
4. [Common Components (Guards, Decorators, DTOs)](#4-common-components-guards-decorators-dtos)
5. [Users Module Implementation](#5-users-module-implementation)
6. [Tasks Module Implementation](#6-tasks-module-implementation)
7. [Crops Module Implementation](#7-crops-module-implementation)
8. [Resources Module Implementation](#8-resources-module-implementation)
9. [Issues Module Implementation](#9-issues-module-implementation)
10. [Attendance Module Implementation](#10-attendance-module-implementation)
11. [Wages Module Implementation](#11-wages-module-implementation)
12. [Leaves Module Implementation](#12-leaves-module-implementation)
13. [Activity Timeline Module](#13-activity-timeline-module)
14. [Swagger API Documentation](#14-swagger-api-documentation)
15. [Frontend Integration Points](#15-frontend-integration-points)
16. [Testing Strategy](#16-testing-strategy)
17. [Deployment & Environment Setup](#17-deployment--environment-setup)

---

## 1. Project Overview & Architecture

### 1.1 Project Structure

```
backend/
├── src/
│   ├── main.ts                           # Application bootstrap
│   ├── app.module.ts                     # Root module
│   ├── common/                          # Shared utilities
│   │   ├── decorators/
│   │   │   └── roles.decorator.ts      # @Roles() decorator
│   │   ├── guards/
│   │   │   └── roles.guard.ts          # Role-based access guard
│   │   ├── enums/
│   │   │   ├── role.enum.ts            # User roles
│   │   │   ├── task-status.enum.ts       # Task statuses
│   │   │   ├── crop-status.enum.ts     # Crop statuses
│   │   │   ├── issue-status.enum.ts    # Issue statuses
│   │   │   └── resource-type.enum.ts     # Resource types
│   │   ├── filters/
│   │   │   └── validation-exception.filter.ts  # Global validation filter
│   │   └── interceptors/
│   │       └── response.interceptor.ts  # Standard response format
│   ├── config/
│   │   └── app.config.ts               # Application configuration
│   ├── users/                          # Users feature module
│   │   ├── users.module.ts
│   │   ├── users.controller.ts
│   │   ├── users.service.ts
│   │   ├── users.repository.ts
│   │   ├── entities/
│   │   │   └── user.entity.ts          # User in-memory entity
│   │   └── dto/
│   │       ├── create-user.dto.ts
│   │       └── update-user.dto.ts
│   ├── tasks/                          # Tasks feature module
│   │   ├── tasks.module.ts
│   │   ├── tasks.controller.ts
│   │   ├── tasks.service.ts
│   │   ├── tasks.repository.ts
│   │   ├── entities/
│   │   │   └── task.entity.ts
│   │   └── dto/
│   │       ├── create-task.dto.ts
│   │       └── update-task.dto.ts
│   ├── crops/                          # Crops feature module
│   │   ├── crops.module.ts
│   │   ├── crops.controller.ts
│   │   ├── crops.service.ts
│   │   ├── crops.repository.ts
│   │   ├── entities/
│   │   │   └── crop.entity.ts
│   │   └── dto/
│   │       ├── create-crop.dto.ts
│   │       └── update-crop.dto.ts
│   ├── resources/                      # Resources feature module
│   │   ├── resources.module.ts
│   │   ├── resources.controller.ts
│   │   ├── resources.service.ts
│   │   ├── resources.repository.ts
│   │   ├── entities/
│   │   │   └── resource.entity.ts
│   │   └── dto/
│   │       ├── create-resource.dto.ts
│   │       └── update-resource.dto.ts
│   ├── issues/                        # Issues feature module
│   │   ├── issues.module.ts
│   │   ├── issues.controller.ts
│   │   ├── issues.service.ts
│   │   ├── issues.repository.ts
│   │   ├── entities/
│   │   │   └── issue.entity.ts
│   │   └── dto/
│   │       ├── create-issue.dto.ts
│   │       └── update-issue.dto.ts
│   ├── attendance/                    # Attendance feature module
│   │   ├── attendance.module.ts
│   │   ├── attendance.controller.ts
│   │   ├── attendance.service.ts
│   │   ├── attendance.repository.ts
│   │   ├── entities/
│   │   │   └── attendance.entity.ts
│   │   └── dto/
│   │       ├── mark-attendance.dto.ts
│   │       └── update-attendance.dto.ts
│   ├── wages/                        # Wages feature module
│   │   ├── wages.module.ts
│   │   ├── wages.controller.ts
│   │   ├── wages.service.ts
│   │   ├── wages.repository.ts
│   │   ├── entities/
│   │   │   └── wage.entity.ts
│   │   └── dto/
│   │       ├── create-wage.dto.ts
│   │       └── calculate-wage.dto.ts
│   ├── leaves/                      # Leaves feature module
│   │   ├── leaves.module.ts
│   │   ├── leaves.controller.ts
│   │   ├── leaves.service.ts
│   │   ├── leaves.repository.ts
│   │   ├── entities/
│   │   │   └── leave.entity.ts
│   │   └── dto/
│   │       ├── apply-leave.dto.ts
│   │       └── update-leave.dto.ts
│   └── activity-timeline/           # Activity Timeline module
│       ├── activity-timeline.module.ts
│       ├── activity-timeline.controller.ts
│       ├── activity-timeline.service.ts
│       ├── activity-timeline.repository.ts
│       ├── entities/
│       │   └── activity.entity.ts
│       └── dto/
│           └── create-activity.dto.ts
├── package.json
├── nest-cli.json
├── tsconfig.json
└── README.md
```

### 1.2 Implementation Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Client Requests                          │
└─────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│                     NestJS Application                          │
│  ┌─────────��────────────────────────────────────────────────┐  │
│  │              Global Middleware Stack                      │  │
│  │  1. Validation Pipe (class-validator)                    │  │
│  │  2. Roles Guard (@Roles decorator check)                 │  │
│  │  3. Swagger Documented Routes                            │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                │                               │
│                                ▼                               │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                   Controllers                            │  │
│  │  - Validates incoming request                            │  │
│  │  - Applies RBAC via @Roles()                             │  │
│  │  - Delegates to Service                                 │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                │                               │
│                                ▼                               │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                    Services                               │  │
│  │  - Business logic                                        │  │
│  │  - Data transformation                                   │  │
│  │  - Coordinates between repositories                    │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                │                               │
│                                ▼                               │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                   Repositories                           │  │
│  │  - In-memory data storage (Map/Array)                     │  │
│  │  - CRUD operations                                       │  │
│  │  - Data persistence for app lifetime                     │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 2. Module Breakdown & Implementation Order

### Implementation Sequence

| Order | Module | Priority | Dependencies |
|-------|-------|----------|--------------|
| 1 | Common (Guards, Decorators, Enums) | Critical | None |
| 2 | Users | Critical | Common |
| 3 | Tasks | High | Users |
| 4 | Crops | High | None |
| 5 | Resources | High | None |
| 6 | Issues | Medium | Users |
| 7 | Attendance | Medium | Users |
| 8 | Wages | Medium | Users, Attendance |
| 9 | Leaves | Medium | Users |
| 10 | Activity Timeline | Low | Tasks, Attendance, Issues |
| 11 | Swagger Documentation | Critical | All modules |
| 12 | Frontend Integration | Critical | All modules |

### Role-Based Access Matrix

| Role | Users | Tasks | Crops | Resources | Issues | Attendance | Wages | Leaves | Timeline |
|------|-------|-------|-------|--------|----------|--------|------------|-------|--------|
| SUPERUSER | CRUD | CRUD | CRUD | CRUD | CRUD | CRUD | CRUD | CRUD | CRUD |
| SUPERVISOR | R/R | CRUD | CRUD | CRUD | CRUD | CRUD(R/W Own) | RU | CR | R |
| FARMER | RU | CRU | CRUD | CRUD | CRUD | CRUD | CRUD | CRUD | R |
| WORKER | R | RU | R | R | CR | RU | R | CR | R |

**Legend**: C=Create, R=Read, U=Update, D=Delete

---

## 3. Core Infrastructure Setup

### 3.1 Project Initialization

**Step 3.1.1**: Initialize NestJS project
```bash
cd backend
npm init -y
npm install @nestjs/core @nestjs/common @nestjs/platform-express @nestjs/swagger reflect-metadata rxjs class-validator class-transformer
npm install -D typescript @types/node @nestjs/cli @nestjs/testing jest ts-node ts-jest @types/jest
```

**Step 3.1.2**: Create `nest-cli.json`
```json
{
  "collection": "@nestjs/schematics",
  "sourceRoot": "src",
  "compilerOptions": {
    "deleteOutDir": true
  }
}
```

**Step 3.1.3**: Create `tsconfig.json`
```json
{
  "compilerOptions": {
    "module": "commonjs",
    "declaration": true,
    "removeComments": true,
    "emitDecoratorMetadata": true,
    "experimentalDecorators": true,
    "allowSyntheticDefaultImports": true,
    "target": "ES2021",
    "sourceMap": true,
    "outDir": "./dist",
    "baseUrl": "./",
    "incremental": true,
    "skipLibCheck": true,
    "strictNullChecks": true,
    "noImplicitAny": true,
    "strictBindCallApply": true,
    "forceConsistentCasingInFileNames": true,
    "noFallthroughCasesInSwitch": true,
    "esModuleInterop": true
  }
}
```

### 3.2 Core Files

**Step 3.2.1**: Create `src/main.ts`
- Bootstrap NestJS application
- Enable CORS for frontend integration
- Apply global validation pipe
- Mount Swagger at `/api/docs`
- Set global prefix `/api`

**Step 3.2.2**: Create `src/app.module.ts`
- Import all feature modules
- Configure global filters and interceptors

**Step 3.2.3**: Create `src/config/app.config.ts`
- Port configuration (default: 3000)
- API prefix configuration
- Swagger configuration

---

## 4. Common Components (Guards, Decorators, DTOs)

### 4.1 Enums

**Step 4.1.1**: Create `src/common/enums/role.enum.ts`
```typescript
export enum UserRole {
  SUPERUSER = 'Superuser',
  SUPERVISOR = 'Supervisor',
  FARMER = 'Farmer',
  WORKER = 'Worker'
}
```

**Step 4.1.2**: Create `src/common/enums/task-status.enum.ts`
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

**Step 4.1.3**: Create `src/common/enums/crop-status.enum.ts`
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

**Step 4.1.4**: Create `src/common/enums/issue-status.enum.ts`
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

**Step 4.1.5**: Create `src/common/enums/resource-type.enum.ts`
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

### 4.2 Role Decorator

**Step 4.2.1**: Create `src/common/decorators/roles.decorator.ts`
- Create custom `@Roles()` decorator
- Accept role array: `@Roles('Superuser', 'Supervisor')`
- Store roles in custom metadata key

### 4.3 Role Guard

**Step 4.3.1**: Create `src/common/guards/roles.guard.ts`
- Extract role from request header (`x-role`)
- Validate against decorated roles
- Handle unauthorized access (403 Forbidden)
- Return proper error for missing role header (401 Unauthorized)

**Implementation Details:**
```typescript
// Header: x-role: Superuser
// Guard checks if user.role is in allowedRoles
// If no role header: 401 Unauthorized
// If role not allowed: 403 Forbidden
```

### 4.4 Response Interceptor

**Step 4.4.1**: Create `src/common/interceptors/response.interceptor.ts`
- Transform all responses to standard format
- Format: `{ success: boolean, data: any, message?: string }`

### 4.5 Validation Filter

**Step 4.5.1**: Create `src/common/filters/validation-exception.filter.ts`
- Handle class-validator validation errors
- Return structured error response
- Format: `{ success: false, errors: validationError[] }`

---

## 5. Users Module Implementation

### 5.1 User Entity (In-Memory)

**File**: `src/users/entities/user.entity.ts`

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| id | number | Yes | Auto-generated unique ID |
| name | string | Yes | Full name (first + last) |
| firstName | string | Yes | First name |
| lastName | string | Yes | Last name |
| email | string | No | Email address |
| phone | string | Yes | Phone number (10-15 digits) |
| role | UserRole | Yes | User role (Superuser/Supervisor/Farmer/Worker) |
| field | string | No | Assigned field/location |
| status | string | Yes | Status (active/pending/blocked) |
| attendance | number | No | Total attendance days |
| tasks | number | No | Completed tasks count |
| joinedDate | string | No | Join date |
| createdAt | Date | Yes | Creation timestamp |
| updatedAt | Date | Yes | Last update timestamp |

### 5.2 User Repository

**File**: `src/users/users.repository.ts`

**Responsibilities:**
- Store users in Map<number, User> (in-memory)
- CRUD operations
- Generate unique IDs
- Search/filter capabilities
- Pagination support

**Methods:**
```typescript
findAll(): User[]
findById(id: number): User | undefined
findByEmail(email: string): User | undefined
findByPhone(phone: string): User | undefined
findByRole(role: UserRole): User[]
search(query: string): User[]
create(user: CreateUserDTO): User
update(id: number, user: UpdateUserDTO): User
delete(id: number): boolean
getNextId(): number
```

### 5.3 User Service

**File**: `src/users/users.service.ts`

**Responsibilities:**
- Business logic for users
- Data validation and transformation
- Coordinate with repository

**Methods:**
```typescript
createUser(dto: CreateUserDTO): User
getAllUsers(filters?: UserFilters): users
getUserById(id: number): User
updateUser(id: number, dto: UpdateUserDTO): User
deleteUser(id: number): boolean
getUsersByRole(role: UserRole): User[]
searchUsers(query: string): User[]
```

### 5.4 User Controller

**File**: `src/users/users.controller.ts`

**Endpoints:**

| Method | Route | Roles | Description |
|--------|-------|-------|-------------|
| GET | /users | All | Get all users |
| GET | /users/:id | All | Get user by ID |
| GET | /users/role/:role | All | Get users by role |
| GET | /users/search | All | Search users |
| POST | /users | Superuser,Supervisor | Create new user |
| PUT | /users/:id | Superuser,Supervisor | Update user |
| DELETE | /users/:id | Superuser | Delete user |

**Step 5.4.1** (Implement):

1. Create `users.module.ts` - Import UsersService, UsersController
2. Create `users.controller.ts` - Define all REST endpoints
3. Create `users.service.ts` - Business logic
4. Create `users.repository.ts` - In-memory data access
5. Create `entities/user.entity.ts` - TypeScript interface
6. Create `dto/create-user.dto.ts` - Validation DTO
7. Create `dto/update-user.dto.ts` - Partial validation DTO

### 5.5 User DTOs

**File**: `src/users/dto/create-user.dto.ts`
```typescript
@IsString()
@IsNotEmpty()
@MinLength(2)
firstName: string;

@IsString()
@IsNotEmpty()
@MinLength(2)
lastName: string;

@IsString()
@IsPhoneValid()  // Custom validator
phone: string;

@IsEmail()
@IsOptional()
email?: string;

@IsEnum(UserRole)
@IsNotEmpty()
role: UserRole;

@IsString()
@IsOptional()
field?: string;
```

**File**: `src/users/dto/update-user.dto.ts`
```typescript
@IsOptional()
@IsString()
firstName?: string;

@IsOptional()
@IsString()
lastName?: string;

@IsOptional()
@IsString()
@IsPhoneValid()
phone?: string;

@IsOptional()
@IsEmail()
email?: string;

@IsOptional()
@IsEnum(UserRole)
role?: UserRole;

@IsOptional()
@IsString()
field?: string;

@IsOptional()
@IsString()
status?: string;
```

### 5.6 Default Seed Data

Initialize with:
- 3 Superusers
- 5 Supervisors
- 10 Farmers
- 20 Workers

---

## 6. Tasks Module Implementation

### 6.1 Task Entity (In-Memory)

**File**: `src/tasks/entities/task.entity.ts`

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| id | number | Yes | Auto-generated |
| title | string | Yes | Task title |
| description | string | No | Short description |
| detailedDescription | string | No | Full description |
| status | TaskStatus | Yes | Current status |
| priority | TaskPriority | Yes | Priority level |
| deadline | string | No | Deadline date/time |
| deadlineTime | string | No | Deadline time |
| location | string | No | Field location |
| fieldSize | string | No | Area size |
| distance | string | No | Distance from base |
| duration | string | No | Expected duration |
| assignedWorkers | string[] | No | Assigned worker IDs |
| currentWorkers | number | No | Current worker count |
| totalWorkers | number | No | Required worker count |
| equipment | string[] | No | Required equipment |
| createdBy | number | Yes | Creator user ID |
| createdAt | Date | Yes | Creation timestamp |
| updatedAt | Date | Yes | Last update |

### 6.2 Task Repository

**File**: `src/tasks/tasks.repository.ts`

**Methods:**
```typescript
findAll(): Task[]
findById(id: number): Task | undefined
findByStatus(status: TaskStatus): Task[]
findByPriority(priority: TaskPriority): Task[]
findByCreator(userId: number): Task[]
findByAssignee(workerId: number): Task[]
findByDate(date: string): Task[]
create(task: CreateTaskDTO): Task
update(id: number, task: UpdateTaskDTO): Task
delete(id: number): boolean
assignWorker(taskId: number, workerId: number): Task
unassignWorker(taskId: number, workerId: number): Task
```

### 6.3 Task Service

**File**: `src/tasks/tasks.service.ts`

**Methods:**
```typescript
createTask(dto: CreateTaskDTO, creatorId: number): Task
getAllTasks(filters?: TaskFilters): Task[]
getTaskById(id: number): Task
updateTask(id: number, dto: UpdateTaskDTO): Task
deleteTask(id: number): boolean
assignWorkerToTask(taskId: number, workerId: number): Task
unassignWorkerFromTask(taskId: number, workerId: number): Task
getTasksByStatus(status: TaskStatus): Task[]
getTasksByPriority(priority: TaskPriority): Task[]
getWorkerTasks(workerId: number): Task[]
updateTaskStatus(id: number, status: TaskStatus): Task
```

### 6.4 Task Controller

**File**: `src/tasks/tasks.controller.ts`

**Endpoints:**

| Method | Route | Roles | Description |
|--------|-------|-------|-------------|
| GET | /tasks | All | Get all tasks |
| GET | /tasks/:id | All | Get task by ID |
| GET | /tasks/status/:status | All | Get tasks by status |
| GET | /tasks/priority/:priority | All | Get tasks by priority |
| GET | /tasks/worker/:workerId | Worker,Farmer | Get worker's tasks |
| POST | /tasks | Superuser,Supervisor,Farmer | Create task |
| PUT | /tasks/:id | Superuser,Supervisor,Farmer | Update task |
| PATCH | /tasks/:id/status | Worker | Update task status |
| DELETE | /tasks/:id | Superuser,Supervisor | Delete task |

### 6.5 Task DTOs

**Create Task DTO:**
- title (required, string)
- description (optional, string)
- detailedDescription (optional, string)
- priority (required, enum)
- deadline (optional, string)
- deadlineTime (optional, string)
- location (optional, string)
- fieldSize (optional, string)
- distance (optional, string)
- duration (optional, string)
- currentWorkers (optional, number)
- totalWorkers (optional, number)
- equipment (optional, string[])

**Update Task DTO:** All fields optional

---

## 7. Crops Module Implementation

### 7.1 Crop Entity (In-Memory)

**File**: `src/crops/entities/crop.entity.ts`

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| id | number | Yes | Auto-generated |
| name | string | Yes | Crop name |
| area | number | Yes | Area in acres |
| field | string | Yes | Field designation |
| season | CropSeason | Yes | Season (Kharif/Rabi) |
| sowingDate | string | No | Sowing date |
| harvestDate | string | No | Expected harvest |
| status | CropStatus | Yes | Current status |
| health | number | No | Health percentage (0-100) |
| createdBy | number | Yes | Creator user ID |
| createdAt | Date | Yes | Creation timestamp |
| updatedAt | Date | Yes | Last update |

### 7.2 Crop Repository

**File**: `src/crops/crops.repository.ts`

**Methods:**
```typescript
findAll(): Crop[]
findById(id: number): Crop | undefined
findByField(field: string): Crop[]
findBySeason(season: CropSeason): Crop[]
findByStatus(status: CropStatus): Crop[]
create(crop: CreateCropDTO): Crop
update(id: number, crop: UpdateCropDTO): Crop
delete(id: number): boolean
getFieldSummary(): { field: string, count: number, totalArea: number }[]
```

### 7.3 Crop Service

**File**: `src/crops/crops.service.ts`

**Methods:**
```typescript
createCrop(dto: CreateCropDTO): Crop
getAllCrops(): Crop[]
getCropById(id: number): Crop
updateCrop(id: number, dto: UpdateCropDTO): Crop
deleteCrop(id: number): boolean
getCropsBySeason(season: CropSeason): Crop[]
getCropsByField(field: string): Crop[]
getActiveCrops(): Crop[]
updateCropStatus(id: number, status: CropStatus): Crop
getCropStatistics(): CropStats
```

### 7.4 Crop Controller

**File**: `src/crops/crops.controller.ts`

**Endpoints:**

| Method | Route | Roles | Description |
|--------|-------|-------|-------------|
| GET | /crops | All | Get all crops |
| GET | /crops/:id | All | Get crop by ID |
| GET | /crops/field/:field | All | Get crops by field |
| GET | /crops/season/:season | All | Get crops by season |
| GET | /crops/stats | All | Get crop statistics |
| POST | /crops | Superuser,Supervisor,Farmer | Create crop |
| PUT | /crops/:id | Superuser,Supervisor,Farmer | Update crop |
| DELETE | /crops/:id | Superuser | Delete crop |

---

## 8. Resources Module Implementation

### 8.1 Resource Entity (In-Memory)

**File**: `src/resources/entities/resource.entity.ts`

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| id | number | Yes | Auto-generated |
| name | string | Yes | Resource name |
| type | ResourceType | Yes | Resource category |
| quantity | number | Yes | Current quantity |
| unit | string | Yes | Unit of measurement |
| threshold | number | Yes | Low stock threshold |
| location | string | No | Storage location |
| notes | string | No | Additional notes |
| status | string | No | Status (good/low/out) |
| createdAt | Date | Yes | Creation timestamp |
| updatedAt | Date | Yes | Last update |

### 8.2 Resource Repository

**File**: `src/resources/resources.repository.ts`

**Methods:**
```typescript
findAll(): Resource[]
findById(id: number): Resource | undefined
findByType(type: ResourceType): Resource[]
findLowStock(): Resource[]
create(resource: CreateResourceDTO): Resource
update(id: number, resource: UpdateResourceDTO): Resource
delete(id: number): boolean
adjustQuantity(id: number, quantity: number): Resource
```

### 8.3 Resource Service

**File**: `src/resources/resources.service.ts`

**Methods:**
```typescript
createResource(dto: CreateResourceDTO): Resource
getAllResources(): Resource[]
getResourceById(id: number): Resource
updateResource(id: number, dto: UpdateResourceDTO): Resource
deleteResource(id: number): boolean
getResourcesByType(type: ResourceType): Resource[]
getLowStockResources(): Resource[]
adjustResourceQuantity(id: number, adjustment: number): Resource
```

### 8.4 Resource Controller

**File**: `src/resources/resources.controller.ts`

**Endpoints:**

| Method | Route | Roles | Description |
|--------|-------|-------|-------------|
| GET | /resources | All | Get all resources |
| GET | /resources/:id | All | Get resource by ID |
| GET | /resources/type/:type | All | Get by type |
| GET | /resources/low-stock | All | Get low stock items |
| POST | /resources | Superuser,Supervisor,Farmer | Create resource |
| PUT | /resources/:id | Superuser,Supervisor,Farmer | Update resource |
| DELETE | /resources/:id | Superuser | Delete resource |

---

## 9. Issues Module Implementation

### 9.1 Issue Entity (In-Memory)

**File**: `src/issues/entities/issue.entity.ts`

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| id | number | Yes | Auto-generated |
| title | string | Yes | Issue title |
| description | string | Yes | Issue description |
| category | IssueCategory | Yes | Category |
| priority | IssuePriority | Yes | Priority |
| status | IssueStatus | Yes | Current status |
| location | string | No | Issue location |
| reporterId | number | Yes | Reporter user ID |
| assigneeId | number | No | Assigned user ID |
| history | IssueHistory[] | No | Status change history |
| createdAt | Date | Yes | Creation timestamp |
| updatedAt | Date | Yes | Last update |

**IssueHistory Interface:**
```typescript
{
  date: string;
  action: string;
  user: string;
}
```

### 9.2 Issue Repository

**File**: `src/issues/issues.repository.ts`

**Methods:**
```typescript
findAll(): Issue[]
findById(id: number): Issue | undefined
findByStatus(status: IssueStatus): Issue[]
findByCategory(category: IssueCategory): Issue[]
findByReporter(reporterId: number): Issue[]
create(issue: CreateIssueDTO): Issue
update(id: number, issue: UpdateIssueDTO): Issue
delete(id: number): boolean
addHistory(id: number, action: string, user: string): Issue
```

### 9.3 Issue Service

**File**: `src/issues/issues.service.ts`

**Methods:**
```typescript
createIssue(dto: CreateIssueDTO, reporterId: number): Issue
getAllIssues(): Issue[]
getIssueById(id: number): Issue
updateIssue(id: number, dto: UpdateIssueDTO): Issue
deleteIssue(id: number): boolean
getIssuesByStatus(status: IssueStatus): Issue[]
getIssuesByCategory(category: IssueCategory): Issue[]
getWorkerIssues(workerId: number): Issue[]
updateIssueStatus(id: number, status: IssueStatus, user: string): Issue
assignIssue(id: number, assigneeId: number): Issue
getIssueStatistics(): IssueStats
```

### 9.4 Issue Controller

**File**: `src/issues/issues.controller.ts`

**Endpoints:**

| Method | Route | Roles | Description |
|--------|-------|-------|-------------|
| GET | /issues | All | Get all issues |
| GET | /issues/:id | All | Get issue by ID |
| GET | /issues/status/:status | All | Get by status |
| GET | /issues/category/:category | All | Get by category |
| GET | /issues/stats | All | Get issue statistics |
| POST | /issues | Worker,Supervisor,Farmer | Report issue |
| PUT | /issues/:id | Superuser,Supervisor,Farmer | Update issue |
| PATCH | /issues/:id/status | Superuser,Supervisor | Update status |
| DELETE | /issues/:id | Superuser | Delete issue |

---

## 10. Attendance Module Implementation

### 10.1 Attendance Entity (In-Memory)

**File**: `src/attendance/entities/attendance.entity.ts`

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| id | number | Yes | Auto-generated |
| userId | number | Yes | Worker ID |
| date | string | Yes | Attendance date |
| checkIn | string | Yes | Check in time |
| checkOut | string | No | Check out time |
| status | string | Yes | Status (present/absent/leave) |
| createdAt | Date | Yes | Creation timestamp |

### 10.2 Attendance Repository

**File**: `src/attendance/attendance.repository.ts`

**Methods:**
```typescript
findAll(): Attendance[]
findByUser(userId: number): Attendance[]
findByUserAndDate(userId: number, date: string): Attendance[]
findByDateRange(startDate: string, endDate: string): Attendance[]
markAttendance(dto: MarkAttendanceDTO): Attendance
updateCheckOut(id: number, checkOut: string): Attendance
getAttendanceSummary(userId: number, month: string): AttendanceSummary
```

### 10.3 Attendance Service

**File**: `src/attendance/attendance.service.ts`

**Methods:**
```typescript
markAttendance(dto: MarkAttendanceDTO): Attendance
getAttendanceByUser(userId: number): Attendance[]
getAttendanceByMonth(userId: number, month: string): Attendance[]
getAttendanceSummary(userId: number, month: string): AttendanceSummary
checkIn(userId: number): Attendance
checkOut(attendanceId: number): Attendance
getTodayAttendance(userId: number): Attendance
```

### 10.4 Attendance Controller

**File**: `src/attendance/attendance.controller.ts`

**Endpoints:**

| Method | Route | Roles | Description |
|--------|-------|-------|-------------|
| GET | /attendance/:userId | All | Get user attendance |
| GET | /attendance/:userId/month/:month | All | Get monthly attendance |
| GET | /attendance/:userId/summary/:month | All | Get attendance summary |
| POST | /attendance/check-in | Worker | Check in |
| POST | /attendance/check-out | Worker | Check out |

---

## 11. Wages Module Implementation

### 11.1 Wage Entity (In-Memory)

**File**: `src/wages/entities/wage.entity.ts`

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| id | number | Yes | Auto-generated |
| userId | number | Yes | Worker ID |
| month | string | Yes | Month (YYYY-MM) |
| hoursWorked | number | Yes | Total hours |
| dailyRate | number | Yes | Daily wage rate |
| totalAmount | number | Yes | Total earnings |
| paymentStatus | string | Yes | paid/pending |
| paymentDate | string | No | Payment date |
| createdAt | Date | Yes | Creation timestamp |

### 11.2 Wage Repository

**File**: `src/wages/wages.repository.ts`

**Methods:**
```typescript
findAll(): Wage[]
findByUser(userId: number): Wage[]
findByMonth(month: string): Wage[]
findByUserAndMonth(userId: number, month: string): Wage[]
create(dto: CreateWageDTO): Wage
update(id: number, dto: UpdateWageDTO): Wage
calculateWage(userId: number, month: string): Wage
getPendingWages(): Wage[]
markAsPaid(wageId: number): Wage
```

### 11.3 Wage Service

**File**: `src/wages/wages.service.ts`

**Methods:**
```typescript
calculateWage(userId: number, month: string): Wage
processMonthlyWages(month: string): Wage[]
getWorkerWages(userId: number): Wage[]
getWageSummary(userId: number, month: string): WageSummary
markWageAsPaid(wageId: number): Wage
getPendingPayments(): Wage[]
getTotalPendingAmount(): number
```

### 11.4 Wage Controller

**File**: `src/wages/wages.controller.ts`

**Endpoints:**

| Method | Route | Roles | Description |
|--------|-------|-------|-------------|
| GET | /wages/:userId | All | Get worker wages |
| GET | /wages/:userId/month/:month | All | Get specific month |
| GET | /wages/:userId/summary | All | Get wage summary |
| POST | /wages/calculate | Superuser,Farmer | Calculate wages |
| POST | /wages/process/:month | Superuser,Farmer | Process monthly |
| PATCH | /wages/:id/paid | Superuser,Farmer | Mark as paid |

---

## 12. Leaves Module Implementation

### 12.1 Leave Entity (In-Memory)

**File**: `src/leaves/entities/leave.entity.ts`

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| id | number | Yes | Auto-generated |
| userId | number | Yes | Applicant user ID |
| leaveType | string | Yes | Leave type |
| startDate | string | Yes | Start date |
| endDate | string | Yes | End date |
| totalDays | number | Yes | Total days |
| reason | string | Yes | Reason |
| status | string | Yes | pending/approved/rejected |
| approverId | number | No | Approver user ID |
| approvedAt | string | No | Approval date |
| createdAt | Date | Yes | Creation timestamp |

### 12.2 Leave Repository

**File**: `src/leaves/leaves.repository.ts`

**Methods:**
```typescript
findAll(): Leave[]
findByUser(userId: number): Leave[]
findPending(): Leave[]
findByStatus(status: string): Leave[]
create(dto: ApplyLeaveDTO): Leave
update(id: number, dto: UpdateLeaveDTO): Leave
approve(id: number, approverId: number): Leave
reject(id: number, approverId: number): Leave
getLeaveBalance(userId: number, year: number): LeaveBalance
```

### 12.3 Leave Service

**File**: `src/leaves/leaves.service.ts`

**Methods:**
```typescript
applyLeave(dto: ApplyLeaveDTO): Leave
getUserLeaves(userId: number): Leave[]
getPendingLeaves(): Leave[]
approveLeave(leaveId: number, approverId: number): Leave
rejectLeave(leaveId: number, approverId: number): Leave
getLeaveBalance(userId: number, year: number): LeaveBalance
getLeaveStatistics(): LeaveStatistics
```

### 12.4 Leave Controller

**File**: `src/leaves/leaves.controller.ts`

**Endpoints:**

| Method | Route | Roles | Description |
|--------|-------|-------|-------------|
| GET | /leaves/:userId | All | Get user leaves |
| GET | /leaves/pending | Superuser,Supervisor,Farmer | Get pending leaves |
| GET | /leaves/stats | Superuser | Get statistics |
| POST | /leaves | Worker | Apply for leave |
| PATCH | /leaves/:id/approve | Superuser,Supervisor,Farmer | Approve leave |
| PATCH | /leaves/:id/reject | Superuser,Supervisor,Farmer | Reject leave |
| DELETE | /leaves/:id | Worker,Superuser | Cancel leave |

---

## 13. Activity Timeline Module

### 13.1 Activity Entity (In-Memory)

**File**: `src/activity-timeline/entities/activity.entity.ts`

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| id | number | Yes | Auto-generated |
| type | string | Yes | Activity type |
| title | string | Yes | Activity title |
| description | string | No | Description |
| userId | number | Yes | Performer user ID |
| relatedEntity | string | No | Related entity (task/crop/issue) |
| relatedId | number | No | Related entity ID |
| status | string | Yes | Completed/ongoing/upcoming |
| date | string | Yes | Activity date |
| createdAt | Date | Yes | Creation timestamp |

### 13.2 Activity Timeline Service

**Methods:**
```typescript
logActivity(dto: CreateActivityDTO): Activity
getTimeline(filters?: TimelineFilters): Activity[]
getUpcoming(): Activity[]
getByEntity(entity: string, entityId: number): Activity[]
getUserTimeline(userId: number): Activity[]
```

### 13.3 Activity Timeline Controller

**Endpoints:**

| Method | Route | Roles | Description |
|--------|-------|-------|-------------|
| GET | /timeline | All | Get full timeline |
| GET | /timeline/user/:userId | All | Get user timeline |
| GET | /timeline/upcoming | All | Get upcoming |
| GET | /timeline/:entity/:entityId | All | Get by entity |
| POST | /timeline | All | Log activity |

---

## 14. Swagger API Documentation

### 14.1 Swagger Setup

**Step 14.1.1**: Install Swagger dependencies
```bash
npm install @nestjs/swagger swagger-ui-express
```

**Step 14.1.2**: Configure Swagger in main.ts
```typescript
const config = new DocumentBuilder()
  .setTitle('ByteFlow Farm Management API')
  .setDescription('Farm Operations & Activity Management Platform API Documentation')
  .setVersion('1.0')
  .addApiKey({ type: 'apiKey', name: 'x-role', in: 'header', description: 'User role (Superuser/Supervisor/Farmer/Worker)' }, 'x-role')
  .addTag('Users', 'User management endpoints')
  .addTag('Tasks', 'Task management endpoints')
  .addTag('Crops', 'Crop planning endpoints')
  .addTag('Resources', 'Resource management endpoints')
  .addTag('Issues', 'Issue reporting endpoints')
  .addTag('Attendance', 'Attendance tracking endpoints')
  .addTag('Wages', 'Wage management endpoints')
  .addTag('Leaves', 'Leave management endpoints')
  .addTag('Timeline', 'Activity timeline endpoints')
  .build();
```

### 14.2 API Documentation Requirements

Each endpoint must include:

1. **Request Body Schema**
   - All required fields
   - Field types
   - Validation rules (via class-transformer decorators)

2. **Response Schema**
   - Success response structure
   - Error response structure
   - HTTP status codes (200, 201, 400, 401, 403, 404)

3. **Header Description**
   - `x-role`: User role for RBAC
   - Example: `x-role: Superuser`

### 14.3 Example Swagger Annotation

```typescript
@ApiOperation({ summary: 'Create new user' })
@ApiResponse({ status: 201, description: 'User created successfully' })
@ApiResponse({ status: 400, description: 'Invalid input data' })
@ApiResponse({ status: 401, description: 'Role header missing' })
@ApiResponse({ status: 403, description: 'Insufficient permissions' })
@ApiBearerAuth('x-role')
@Roles(UserRole.SUPERUSER, UserRole.SUPERVISOR)
@Post()
createUser(@Body() createUserDto: CreateUserDto) {
  return this.usersService.createUser(createUserDto);
}
```

---

## 15. Frontend Integration Points

### 15.1 API Base URL

```
Base URL: http://localhost:3000/api
```

### 15.2 Frontend Integration Mapping

| Frontend Page | API Endpoint | HTTP Method |
|-------------|------------|-----------|
| User Management | /users | GET, POST |
| User Edit | /users/:id | PUT |
| User Delete | /users/:id | DELETE |
| Add Worker | /users | POST |
| Task List | /tasks | GET |
| Task Create | /tasks | POST |
| Task Update | /tasks/:id | PUT |
| Task Status Update | /tasks/:id/status | PATCH |
| Crop List | /crops | GET |
| Crop Create | /crops | POST |
| Resource List | /resources | GET |
| Resource Create | /resources | POST |
| Issue List | /issues | GET |
| Issue Create | /issues | POST |
| Issue Update | /issues/:id | PUT |
| Attendance Check-in | /attendance/check-in | POST |
| My Wages | /wages/:userId | GET |
| Apply Leave | /leaves | POST |

### 15.3 Header Requirements

All frontend API calls must include:
```javascript
headers: {
  'x-role': localStorage.getItem('userRole') || 'Worker'
}
```

---

## 16. Testing Strategy

### 16.1 Unit Tests

**Step 16.1.1**: Create test for each service
```bash
# Test file pattern: *.service.spec.ts
# Run: npm test
```

**Test Coverage Targets:**
- [ ] UsersService: 100%
- [ ] TasksService: 100%
- [ ] CropsService: 100%
- [ ] ResourcesService: 100%
- [ ] IssuesService: 100%
- [ ] AttendanceService: 100%
- [ ] WagesService: 100%
- [ ] LeavesService: 100%

### 16.2 Integration Tests

**Step 16.2.1**: Create E2E tests for critical flows
```bash
# Test file pattern: test/*.e2e-spec.ts
# Run: npm run test:e2e
```

**Critical Flows:**
- [ ] User CRUD operations
- [ ] Task creation and status update
- [ ] Attendance check-in/check-out
- [ ] Wage calculation
- [ ] RBAC authorization

### 16.3 Test Utilities

**Step 16.3.1**: Create test data seeds
- Sample users for all roles
- Sample tasks in various states
- Sample crops with different statuses

---

## 17. Deployment & Environment Setup

### 17.1 Development Environment

**Step 17.1.1**: Setup development server
```bash
npm install
npm run start:dev
# Server runs at http://localhost:3000
# API docs at http://localhost:3000/api/docs
```

### 17.2 Production Build

**Step 17.2.1**: Build for production
```bash
npm run build
# Output in dist/
```

**Step 17.2.2**: Run production build
```bash
npm run start:prod
```

### 17.3 Environment Variables

Create `.env` file:
```env
PORT=3000
API_PREFIX=api
NODE_ENV=development
```

### 17.4 Package.json Scripts

```json
{
  "scripts": {
    "build": "nest build",
    "start": "nest start",
    "start:dev": "nest start --watch",
    "start:prod": "node dist/main",
    "test": "jest",
    "test:watch": "jest --watch",
    "test:cov": "jest --coverage",
    "test:e2e": "jest --config ./test/jest-e2e.json",
    "lint": "eslint \"{src,apps,libs,test}/**/*.ts\""
  }
}
```

---

## Implementation Checklist

### Phase 1: Core Infrastructure [ ]
- [ ] 3.1 Initialize NestJS project
- [ ] 3.2 Create core configuration files
- [ ] 4.1 Create all enums
- [ ] 4.2 Create role decorator
- [ ] 4.3 Create role guard
- [ ] 4.4 Create response interceptor
- [ ] 4.5 Create validation filter

### Phase 2: Feature Modules [ ]
- [ ] 5.1 Implement Users module
- [ ] 6.1 Implement Tasks module
- [ ] 7.1 Implement Crops module
- [ ] 8.1 Implement Resources module
- [ ] 9.1 Implement Issues module
- [ ] 10.1 Implement Attendance module
- [ ] 11.1 Implement Wages module
- [ ] 12.1 Implement Leaves module
- [ ] 13.1 Implement Activity Timeline module

### Phase 3: Documentation & Integration [ ]
- [ ] 14.1 Configure Swagger
- [ ] 14.2 Document all endpoints
- [ ] 15.1 Frontend integration testing
- [ ] 15.2 End-to-end testing

### Phase 4: Testing & Deployment [ ]
- [ ] 16.1 Write unit tests
- [ ] 16.2 Write E2E tests
- [ ] 17.1 Setup production build
- [ ] 17.2 Create deployment instructions

---

## Success Criteria

1. All REST APIs functional with in-memory data
2. RBAC enforced via role header
3. Swagger documentation complete
4. Frontend successfully replaces all mock data
5. Validation and error handling working
6. Unit tests passing
7. Application builds without errors

---

**Document Version**: 1.0  
**Last Updated**: 2026-04-24  
**Author**: ByteFlow Backend Development Plan