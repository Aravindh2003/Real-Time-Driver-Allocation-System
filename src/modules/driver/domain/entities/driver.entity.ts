import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  VersionColumn,
  Index,
} from 'typeorm';
import { DriverStatus } from '@common/enums';
import { VehicleType } from '@common/enums';

@Entity('drivers')
@Index('idx_drivers_status', ['status'])
@Index('idx_drivers_status_vehicle', ['status', 'vehicleType'])
export class DriverEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    type: 'enum',
    enum: DriverStatus,
    default: DriverStatus.OFFLINE,
  })
  status!: DriverStatus;

  @Column({ name: 'current_latitude', type: 'double precision', nullable: true })
  currentLatitude!: number | null;

  @Column({ name: 'current_longitude', type: 'double precision', nullable: true })
  currentLongitude!: number | null;

  @Column({ name: 'last_location_update_at', type: 'timestamptz', nullable: true })
  lastLocationUpdateAt!: Date | null;

  @Column({ name: 'current_ride_id', type: 'uuid', nullable: true })
  currentRideId!: string | null;

  @Column({
    name: 'vehicle_type',
    type: 'enum',
    enum: VehicleType,
    default: VehicleType.SEDAN,
  })
  vehicleType!: VehicleType;

  @Column({ type: 'numeric', precision: 3, scale: 2, default: 5.0 })
  rating!: number;

  @Column({ name: 'total_trips', type: 'integer', default: 0 })
  totalTrips!: number;

  @Column({ name: 'is_verified', type: 'boolean', default: false })
  isVerified!: boolean;

  @Column({ name: 'is_deleted', type: 'boolean', default: false })
  isDeleted!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @VersionColumn()
  version!: number;
}
