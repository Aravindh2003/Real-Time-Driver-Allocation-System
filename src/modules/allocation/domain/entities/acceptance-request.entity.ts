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
import { AcceptanceOutcome } from '@common/enums';
import { RideEntity } from '@modules/ride/domain/entities/ride.entity';
import { DriverEntity } from '@modules/driver/domain/entities/driver.entity';

@Entity('acceptance_requests')
@Unique('uq_idempotency_key', ['idempotencyKey'])
@Unique('uq_acceptance_ride_driver', ['rideId', 'driverId', 'attemptNumber'])
@Index('idx_acceptance_requests_ride', ['rideId'])
@Index('idx_acceptance_requests_driver', ['driverId'])
@Index('idx_acceptance_requests_outcome', ['outcome'])
export class AcceptanceRequestEntity {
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

  @Column({ name: 'idempotency_key', type: 'varchar', length: 255 })
  idempotencyKey!: string;

  @Column({
    type: 'enum',
    enum: AcceptanceOutcome,
  })
  outcome!: AcceptanceOutcome;

  @Column({ name: 'processed_at', type: 'timestamptz', default: () => 'NOW()' })
  processedAt!: Date;

  @Column({ name: 'latency_ms', type: 'integer', nullable: true })
  latencyMs!: number | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
