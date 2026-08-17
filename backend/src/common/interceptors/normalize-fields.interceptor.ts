import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from "@nestjs/common";
import { Observable } from "rxjs";
import { map } from "rxjs/operators";

export interface TaskNormalizationOptions {
  mapTaskName?: boolean;
}

@Injectable()
export class NormalizeTaskFieldsInterceptor
  implements NestInterceptor, TaskNormalizationOptions
{
  mapTaskName: boolean;

  constructor(options: TaskNormalizationOptions = {}) {
    this.mapTaskName = options.mapTaskName ?? true;
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    return next.handle().pipe(map((data) => this.normalize(data)));
  }

  normalize(data: any): any {
    if (!data) return data;

    if (Array.isArray(data)) {
      return data.map((item) => this.normalizeTask(item));
    }

    if (data.id !== undefined) {
      return this.normalizeTask(data);
    }

    return data;
  }

  private normalizeTask(task: any): any {
    if (!task || typeof task !== "object") return task;

    const normalized = { ...task };

    if (task.taskName && !task.title) {
      normalized.title = task.taskName;
    } else if (task.title && !task.taskName) {
      normalized.taskName = task.title;
    }

    if (task.workerId && !task.assignedWorkers) {
      normalized.assignedWorkers = [task.workerId];
    } else if (
      task.assignedWorkers &&
      !task.workerId &&
      task.assignedWorkers.length === 1
    ) {
      normalized.workerId = task.assignedWorkers[0];
    }

    if (task.dueDate && !task.deadline) {
      normalized.deadline = task.dueDate;
    } else if (task.deadline && !task.dueDate) {
      normalized.dueDate = task.deadline;
    }

    if (task.field && !task.location) {
      normalized.location = task.field;
    } else if (task.location && !task.field) {
      normalized.field = task.location;
    }

    if (task.assignedLocation && !task.location) {
      normalized.location = task.assignedLocation;
    }

    if (task.desc && !task.description) {
      normalized.description = task.desc;
    } else if (task.description && !task.desc) {
      normalized.desc = task.description;
    }

    if (task.shortDesc && !task.description) {
      normalized.description = task.shortDesc;
    } else if (task.description && !task.shortDesc) {
      normalized.shortDesc = task.description;
    }

    return normalized;
  }
}

@Injectable()
export class NormalizeUserFieldsInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    return next.handle().pipe(map((data) => this.normalize(data)));
  }

  normalize(data: any): any {
    if (!data) return data;

    if (Array.isArray(data)) {
      return data.map((item) => this.normalizeUser(item));
    }

    if (data.id !== undefined) {
      return this.normalizeUser(data);
    }

    return data;
  }

  private normalizeUser(user: any): any {
    if (!user || typeof user !== "object") return user;

    const normalized = { ...user };

    if (user.name && !user.firstName && !user.lastName) {
      const parts = user.name.split(/\s+/).filter(Boolean);
      normalized.firstName = parts[0] || "";
      normalized.lastName = parts.slice(1).join(" ") || "";
    }

    if (user.firstName && user.lastName && !user.name) {
      normalized.name = `${user.firstName} ${user.lastName}`.trim();
    } else if (user.name && !user.firstName && !user.lastName) {
      normalized.name = user.name.trim();
    }

    if (normalized.firstName && normalized.lastName && normalized.lastName.toLowerCase() === normalized.firstName.toLowerCase()) {
      normalized.lastName = "";
      normalized.name = `${normalized.firstName}`.trim();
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

    if (user.assignedLocation && !user.field) {
      normalized.field = user.assignedLocation;
    }

    return normalized;
  }
}

@Injectable()
export class NormalizeResourceFieldsInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    return next.handle().pipe(map((data) => this.normalize(data)));
  }

  normalize(data: any): any {
    if (!data) return data;

    if (Array.isArray(data)) {
      return data.map((item) => this.normalizeResource(item));
    }

    if (data.id !== undefined) {
      return this.normalizeResource(data);
    }

    return data;
  }

  private normalizeResource(resource: any): any {
    if (!resource || typeof resource !== "object") return resource;

    const normalized = { ...resource };

    if (resource.resourceName && !resource.name) {
      normalized.name = resource.resourceName;
    } else if (resource.name && !resource.resourceName) {
      normalized.resourceName = resource.name;
    }

    if (resource.resourceType && !resource.type) {
      normalized.type = resource.resourceType;
    } else if (resource.type && !resource.resourceType) {
      normalized.resourceType = resource.type;
    }

    if (resource.quantityInStock && !resource.quantity) {
      normalized.quantity = resource.quantityInStock;
    } else if (resource.quantity && !resource.quantityInStock) {
      normalized.quantityInStock = resource.quantity;
    }

    return normalized;
  }
}
