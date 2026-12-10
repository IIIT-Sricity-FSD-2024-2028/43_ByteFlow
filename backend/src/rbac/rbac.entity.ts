import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { User } from '../users/user.entity';

@Entity('roles')
export class RoleRecord {
  @PrimaryColumn({ type: 'varchar', length: 40 })
  name: string;

  @Column({ type: 'varchar', length: 60 })
  label: string;
}

@Entity('permissions')
export class PermissionRecord {
  @PrimaryColumn({ type: 'varchar', length: 80 })
  code: string;
}

@Entity('role_permissions')
export class RolePermission {
  @PrimaryColumn({ type: 'varchar', length: 40 })
  role: string;

  @PrimaryColumn({ type: 'varchar', length: 80 })
  permission: string;

  @ManyToOne(() => RoleRecord, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'role' })
  roleRecord?: RoleRecord;

  @ManyToOne(() => PermissionRecord, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'permission' })
  permissionRecord?: PermissionRecord;
}

// A per-account grant or denial that takes precedence over the role.
@Entity('user_permissions')
export class UserPermission {
  @PrimaryColumn({ name: 'user_id', type: 'int' })
  userId: number;

  @PrimaryColumn({ type: 'varchar', length: 80 })
  permission: string;

  @Column({ type: 'boolean' })
  granted: boolean;

  @Column({ name: 'expires_at', type: 'timestamptz', nullable: true })
  expiresAt: Date | null;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @ManyToOne(() => PermissionRecord, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'permission' })
  permissionRecord?: PermissionRecord;
}
