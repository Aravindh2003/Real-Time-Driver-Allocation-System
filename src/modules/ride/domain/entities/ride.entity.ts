import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  VersionColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { RideStatus } from '@common/enums';
import { VehicleType } from '@common/enums';
import { DriverEntity } from '@modules/driver/domain/entities/driver.entity';

@Entity('rides')
@Index('idx_rides_status', ['status'])
@Index('idx_rides_rider', ['riderId'])
@Index('idx_rides_assigned_driver', ['assignedDriverId'])
@Index('idx_rides_created_at', ['createdAt'])
export class RideEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'rider_id', type: 'uuid' })
  riderId!: string;

  @Column({
    type: 'enum',
    enum: RideStatus,
    default: RideStatus.REQUESTED,
  })
  status!: RideStatus;

  @Column({ name: 'pickup_latitude', type: 'double precision' })
  pickupLatitude!: number;

  @Column({ name: 'pickup_longitude', type: 'double precision' })
  pickupLongitude!: number;

  @Column({ name: 'dropoff_latitude', type: 'double precision' })
  dropoffLatitude!: number;

  @Column({ name: 'dropoff_longitude', type: 'double precision' })
  dropoffLongitude!: number;

  @Column({
    name: 'vehicle_type',
    type: 'enum',
    enum: VehicleType,
    default: VehicleType.SEDAN,
  })
  vehicleType!: VehicleType;

  @Column({ name: 'search_radius_km', type: 'numeric', precision: 5, scale: 2, default: 5.0 })
  searchRadiusKm!: number;

  @Column({ name: 'max_drivers_to_notify', type: 'integer', default: 10 })
  maxDriversToNotify!: number;

  @Column({ name: 'current_attempt', type: 'integer', default: 0 })
  currentAttempt!: number;

  @Column({ name: 'max_attempts', type: 'integer', default: 3 })
  maxAttempts!: number;

  @Column({ name: 'assigned_driver_id', type: 'uuid', nullable: true })
  assignedDriverId!: string | null;

  @ManyToOne(() => DriverEntity, { nullable: true })
  @JoinColumn({ name: 'assigned_driver_id' })
  assignedDriver?: DriverEntity;

  @Column({ name: 'assigned_at', type: 'timestamptz', nullable: true })
  assignedAt!: Date | null;

  @Column({ name: 'requested_at', type: 'timestamptz', default: () => 'NOW()' })
  requestedAt!: Date;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt!: Date;

  @Column({ name: 'cancelled_at', type: 'timestamptz', nullable: true })
  cancelledAt!: Date | null;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt!: Date | null;

  @Column({ name: 'cancellation_reason', type: 'text', nullable: true })
  cancellationReason!: string | null;

  @Column({ type: 'jsonb', default: '{}' })
  metadata!: Record<string, unknown>;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @VersionColumn()
  version!: number;
}
