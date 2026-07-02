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
import { AssignmentStatus } from '@common/enums';
import { RideEntity } from '@modules/ride/domain/entities/ride.entity';
import { DriverEntity } from '@modules/driver/domain/entities/driver.entity';

@Entity('ride_assignments')
@Unique('uq_ride_assignment_ride', ['rideId'])
@Index('idx_ride_assignments_driver', ['driverId'])
@Index('idx_ride_assignments_status', ['status'])
export class RideAssignmentEntity {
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

  @Column({ name: 'assigned_at', type: 'timestamptz', default: () => 'NOW()' })
  assignedAt!: Date;

  @Column({ name: 'responded_at', type: 'timestamptz', nullable: true })
  respondedAt!: Date | null;

  @Column({ name: 'distance_to_pickup_km', type: 'numeric', precision: 6, scale: 3, nullable: true })
  distanceToPickupKm!: number | null;

  @Column({ name: 'estimated_arrival_seconds', type: 'integer', nullable: true })
  estimatedArrivalSeconds!: number | null;

  @Column({
    type: 'enum',
    enum: AssignmentStatus,
    default: AssignmentStatus.PENDING,
  })
  status!: AssignmentStatus;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
