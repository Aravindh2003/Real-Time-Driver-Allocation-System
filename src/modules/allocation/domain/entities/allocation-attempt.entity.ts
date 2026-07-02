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
import { AttemptStatus } from '@common/enums';
import { RideEntity } from '@modules/ride/domain/entities/ride.entity';

@Entity('allocation_attempts')
@Unique('uq_allocation_attempt', ['rideId', 'attemptNumber'])
@Index('idx_allocation_attempts_ride', ['rideId'])
export class AllocationAttemptEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'ride_id', type: 'uuid' })
  rideId!: string;

  @ManyToOne(() => RideEntity)
  @JoinColumn({ name: 'ride_id' })
  ride?: RideEntity;

  @Column({ name: 'attempt_number', type: 'integer' })
  attemptNumber!: number;

  @Column({
    type: 'enum',
    enum: AttemptStatus,
    default: AttemptStatus.IN_PROGRESS,
  })
  status!: AttemptStatus;

  @Column({ name: 'drivers_notified', type: 'uuid', array: true, default: '{}' })
  driversNotified!: string[];

  @Column({ name: 'drivers_responded', type: 'uuid', array: true, default: '{}' })
  driversResponded!: string[];

  @Column({ name: 'search_radius_km', type: 'numeric', precision: 5, scale: 2 })
  searchRadiusKm!: number;

  @Column({ name: 'started_at', type: 'timestamptz', default: () => 'NOW()' })
  startedAt!: Date;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt!: Date;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt!: Date | null;

  @Column({ name: 'failure_reason', type: 'text', nullable: true })
  failureReason!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
