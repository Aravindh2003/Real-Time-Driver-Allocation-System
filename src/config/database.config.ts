import { registerAs } from '@nestjs/config';

export const databaseConfig = registerAs('database', () => ({
  host: process.env.DATABASE_HOST || 'localhost',
  port: parseInt(process.env.DATABASE_PORT || '5432', 10),
  name: process.env.DATABASE_NAME || 'ride_allocation',
  user: process.env.DATABASE_USER || 'app',
  password: process.env.DATABASE_PASSWORD || 'changeme',
  ssl: process.env.DATABASE_SSL === 'true',
  poolSize: parseInt(process.env.DATABASE_POOL_SIZE || '20', 10),
  logging: process.env.DATABASE_LOGGING === 'true',
}));
