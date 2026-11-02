import {
  Column,
  Entity,
  PrimaryColumn,
  UpdateDateColumn,
} from "typeorm";

@Entity("support_settings")
export class SupportSettings {
  @PrimaryColumn({ type: "integer", default: 1 })
  id: number;

  @Column({ type: "varchar", length: 64, default: "Asia/Kolkata" })
  timezone: string;

  @Column({ name: "business_day_start", type: "time", default: "09:00" })
  businessDayStart: string;

  @Column({ name: "business_day_end", type: "time", default: "18:00" })
  businessDayEnd: string;

  @Column({
    name: "business_days",
    type: "varchar",
    length: 20,
    default: "1,2,3,4,5,6",
  })
  businessDays: string;

  @Column({ name: "reopen_window_days", type: "integer", default: 7 })
  reopenWindowDays: number;

  @Column({ name: "max_customer_urgent_open", type: "integer", default: 1 })
  maxCustomerUrgentOpen: number;

  @Column({ name: "sla_warning_minutes", type: "integer", default: 30 })
  slaWarningMinutes: number;

  @Column({
    name: "internal_notes_shared_with_agents",
    type: "boolean",
    default: true,
  })
  internalNotesSharedWithAgents: boolean;

  @Column({ name: "last_sla_sweep_at", type: "timestamptz", nullable: true })
  lastSlaSweepAt?: Date | null;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
