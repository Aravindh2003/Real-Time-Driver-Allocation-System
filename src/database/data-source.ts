import { DataSource } from 'typeorm';
import { DriverEntity } from '@modules/driver/domain/entities/driver.entity';
import { RideEntity } from '@modules/ride/domain/entities/ride.entity';
import { RideAssignmentEntity } from '@modules/allocation/domain/entities/ride-assignment.entity';
import { AllocationAttemptEntity } from '@modules/allocation/domain/entities/allocation-attempt.entity';
import { AcceptanceRequestEntity } from '@modules/allocation/domain/entities/acceptance-request.entity';
import { DriverNotificationEntity } from '@modules/notification/domain/entities/driver-notification.entity';
import { AuditLogEntity } from '@modules/audit/domain/entities/audit-log.entity';

export const entities = [
  DriverEntity,
  RideEntity,
  RideAssignmentEntity,
  AllocationAttemptEntity,
  AcceptanceRequestEntity,
  DriverNotificationEntity,
  AuditLogEntity,
];

export default new DataSource({
  type: 'postgres',
  host: process.env.DATABASE_HOST || 'localhost',
  port: parseInt(process.env.DATABASE_PORT || '5432', 10),
  database: process.env.DATABASE_NAME || 'ride_allocation',
  username: process.env.DATABASE_USER || 'app',
  password: process.env.DATABASE_PASSWORD || 'changeme',
  entities,
  migrations: [__dirname + '/migrations/*{.ts,.js}'],
  synchronize: false,
  logging: process.env.DATABASE_LOGGING === 'true',
});
