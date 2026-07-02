import { plainToInstance } from 'class-transformer';
import { IsEnum, IsNumber, IsString, IsBoolean, IsOptional, Min, Max, validateSync } from 'class-validator';

enum Environment {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

export class EnvironmentVariables {
  @IsEnum(Environment)
  NODE_ENV!: Environment;

  @IsNumber()
  @Min(1)
  @Max(65535)
  PORT!: number;

  @IsString()
  HOST!: string;

  @IsString()
  DATABASE_HOST!: string;

  @IsNumber()
  @Min(1)
  @Max(65535)
  DATABASE_PORT!: number;

  @IsString()
  DATABASE_NAME!: string;

  @IsString()
  DATABASE_USER!: string;

  @IsString()
  DATABASE_PASSWORD!: string;

  @IsBoolean()
  DATABASE_SSL!: boolean;

  @IsNumber()
  @Min(1)
  @Max(100)
  DATABASE_POOL_SIZE!: number;

  @IsBoolean()
  @IsOptional()
  DATABASE_LOGGING?: boolean;

  @IsString()
  REDIS_HOST!: string;

  @IsNumber()
  @Min(1)
  @Max(65535)
  REDIS_PORT!: number;

  @IsString()
  @IsOptional()
  REDIS_PASSWORD?: string;

  @IsNumber()
  @Min(0)
  @Max(15)
  REDIS_DB!: number;

  @IsString()
  REDIS_KEY_PREFIX!: string;

  @IsNumber()
  @Min(1000)
  ALLOCATION_ACCEPTANCE_WINDOW_MS!: number;

  @IsNumber()
  @Min(1)
  @Max(10)
  ALLOCATION_MAX_RETRY_ATTEMPTS!: number;

  @IsNumber()
  @Min(100)
  ALLOCATION_RETRY_BACKOFF_BASE_MS!: number;

  @IsNumber()
  @Min(1)
  ALLOCATION_RETRY_BACKOFF_MULTIPLIER!: number;

  @IsNumber()
  @Min(1000)
  ALLOCATION_RETRY_BACKOFF_MAX_MS!: number;

  @IsNumber()
  @Min(0.1)
  @Max(50)
  ALLOCATION_SEARCH_RADIUS_KM!: number;

  @IsNumber()
  @Min(0.1)
  ALLOCATION_SEARCH_RADIUS_EXPANSION_KM!: number;

  @IsNumber()
  @Min(1)
  @Max(100)
  ALLOCATION_MAX_SEARCH_RADIUS_KM!: number;

  @IsNumber()
  @Min(1)
  @Max(50)
  ALLOCATION_MAX_DRIVERS_TO_NOTIFY!: number;

  @IsNumber()
  @Min(10000)
  ALLOCATION_MAX_RIDE_LIFETIME_MS!: number;

  @IsNumber()
  @Min(1000)
  ALLOCATION_NOTIFICATION_TTL_MS!: number;

  @IsBoolean()
  ALLOCATION_EXCLUDE_PREVIOUSLY_NOTIFIED!: boolean;

  @IsString()
  @IsOptional()
  LOG_LEVEL?: string;

  @IsNumber()
  @IsOptional()
  RATE_LIMIT_TTL?: number;

  @IsNumber()
  @IsOptional()
  RATE_LIMIT_MAX?: number;
}

export function validate(config: Record<string, unknown>): EnvironmentVariables {
  const validatedConfig = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });

  const errors = validateSync(validatedConfig, {
    skipMissingProperties: false,
  });

  if (errors.length > 0) {
    const errorMessages = errors.map((err) => {
      const constraints = err.constraints ? Object.values(err.constraints) : ['unknown error'];
      return `${err.property}: ${constraints.join(', ')}`;
    });
    throw new Error(`Environment validation failed:\n${errorMessages.join('\n')}`);
  }

  return validatedConfig;
}
