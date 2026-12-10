import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('messages')
export class Message {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'sender_id', type: 'int' }) senderId: number;
  @Column({ name: 'recipient_id', type: 'int' }) recipientId: number;
  @Column({ type: 'varchar', length: 2000 }) body: string;
  @Column({ name: 'read_at', type: 'timestamptz', nullable: true }) readAt: Date | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}
