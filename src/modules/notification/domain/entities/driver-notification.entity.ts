import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
  Unique,
} from 'typeorm';
import { NotificationStatus, NotificationType } from '@common/enums';
import { RideEntity } from '@modules/ride/domain/entities/ride.entity';
import { DriverEntity } from '@modules/driver/domain/entities/driver.entity';

@Entity('driver_notifications')
@Unique('uq_notification_ride_driver_attempt', ['rideId', 'driverId', 'attemptNumber'])
@Index('idx_notifications_ride', ['rideId'])
@Index('idx_notifications_driver_status', ['driverId', 'status'])
export class DriverNotificationEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'ride_id', type: 'uuid' })
  rideId!: string;

  @ManyToOne(() => RideEntity)
  @JoinColumn({ name: 'ride_id' })
  ride?: RideEntity;

  @Column({ name: 'driver_id', type: 'uuid' })
  driverId!: string;

  @ManyToOne(() => DriverEntity)
  @JoinColumn({ name: 'driver_id' })
  driver?: DriverEntity;

  @Column({ name: 'attempt_number', type: 'integer' })
  attemptNumber!: number;

  @Column({
    type: 'enum',
    enum: NotificationType,
    default: NotificationType.RIDE_OFFER,
  })
  type!: NotificationType;

  @Column({
    type: 'enum',
    enum: NotificationStatus,
    default: NotificationStatus.PENDING,
  })
  status!: NotificationStatus;

  @Column({ name: 'sent_at', type: 'timestamptz', nullable: true })
  sentAt!: Date | null;

  @Column({ name: 'delivered_at', type: 'timestamptz', nullable: true })
  deliveredAt!: Date | null;

  @Column({ name: 'responded_at', type: 'timestamptz', nullable: true })
  respondedAt!: Date | null;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt!: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
