import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1719835200000 implements MigrationInterface {
  name = 'InitialSchema1719835200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);

    // Create enum types
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE driver_status AS ENUM (
          'OFFLINE', 'ONLINE', 'AVAILABLE', 'BUSY', 'NOTIFIED',
          'RESPONDING', 'ON_TRIP', 'INACTIVE'
        );
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE ride_status AS ENUM (
          'REQUESTED', 'SEARCHING', 'NOTIFYING', 'WAITING_FOR_ACCEPTANCE',
          'ASSIGNING', 'ASSIGNED', 'DRIVER_EN_ROUTE', 'TIMEOUT',
          'RETRYING', 'CANCELLED', 'FAILED', 'EXPIRED'
        );
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE vehicle_type AS ENUM ('SEDAN', 'SUV', 'PREMIUM', 'ECONOMY');
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE assignment_status AS ENUM ('PENDING', 'CONFIRMED', 'DRIVER_EN_ROUTE', 'CANCELLED');
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE attempt_status AS ENUM ('IN_PROGRESS', 'ACCEPTED', 'TIMEOUT', 'FAILED', 'CANCELLED');
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE acceptance_outcome AS ENUM (
          'WON', 'LOST_RACE', 'RIDE_EXPIRED', 'RIDE_CANCELLED',
          'DRIVER_INELIGIBLE', 'DUPLICATE_REQUEST'
        );
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE notification_status AS ENUM ('PENDING', 'SENT', 'DELIVERED', 'FAILED', 'EXPIRED', 'RESPONDED');
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE notification_type AS ENUM ('RIDE_OFFER', 'RIDE_CANCELLED', 'RIDE_ASSIGNED', 'OFFER_EXPIRED');
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;
    `);

    // Create drivers table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS drivers (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        status driver_status NOT NULL DEFAULT 'OFFLINE',
        current_latitude DOUBLE PRECISION,
        current_longitude DOUBLE PRECISION,
        last_location_update_at TIMESTAMPTZ,
        current_ride_id UUID,
        vehicle_type vehicle_type NOT NULL DEFAULT 'SEDAN',
        rating NUMERIC(3, 2) NOT NULL DEFAULT 5.00,
        total_trips INTEGER NOT NULL DEFAULT 0,
        is_verified BOOLEAN NOT NULL DEFAULT false,
        is_deleted BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        version INTEGER NOT NULL DEFAULT 1,
        CONSTRAINT chk_rating CHECK (rating >= 0 AND rating <= 5),
        CONSTRAINT chk_total_trips CHECK (total_trips >= 0),
        CONSTRAINT chk_latitude CHECK (current_latitude IS NULL OR (current_latitude >= -90 AND current_latitude <= 90)),
        CONSTRAINT chk_longitude CHECK (current_longitude IS NULL OR (current_longitude >= -180 AND current_longitude <= 180))
      )
    `);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_drivers_status ON drivers(status) WHERE is_deleted = false`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_drivers_status_vehicle ON drivers(status, vehicle_type) WHERE is_deleted = false`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_drivers_current_ride ON drivers(current_ride_id) WHERE current_ride_id IS NOT NULL`);

    // Create rides table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS rides (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        rider_id UUID NOT NULL,
        status ride_status NOT NULL DEFAULT 'REQUESTED',
        pickup_latitude DOUBLE PRECISION NOT NULL,
        pickup_longitude DOUBLE PRECISION NOT NULL,
        dropoff_latitude DOUBLE PRECISION NOT NULL,
        dropoff_longitude DOUBLE PRECISION NOT NULL,
        vehicle_type vehicle_type NOT NULL DEFAULT 'SEDAN',
        search_radius_km NUMERIC(5, 2) NOT NULL DEFAULT 5.00,
        max_drivers_to_notify INTEGER NOT NULL DEFAULT 10,
        current_attempt INTEGER NOT NULL DEFAULT 0,
        max_attempts INTEGER NOT NULL DEFAULT 3,
        assigned_driver_id UUID REFERENCES drivers(id),
        assigned_at TIMESTAMPTZ,
        requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        expires_at TIMESTAMPTZ NOT NULL,
        cancelled_at TIMESTAMPTZ,
        completed_at TIMESTAMPTZ,
        cancellation_reason TEXT,
        metadata JSONB DEFAULT '{}',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        version INTEGER NOT NULL DEFAULT 1,
        CONSTRAINT chk_pickup_lat CHECK (pickup_latitude >= -90 AND pickup_latitude <= 90),
        CONSTRAINT chk_pickup_lng CHECK (pickup_longitude >= -180 AND pickup_longitude <= 180),
        CONSTRAINT chk_dropoff_lat CHECK (dropoff_latitude >= -90 AND dropoff_latitude <= 90),
        CONSTRAINT chk_dropoff_lng CHECK (dropoff_longitude >= -180 AND dropoff_longitude <= 180),
        CONSTRAINT chk_search_radius CHECK (search_radius_km > 0 AND search_radius_km <= 50),
        CONSTRAINT chk_max_drivers CHECK (max_drivers_to_notify > 0 AND max_drivers_to_notify <= 50),
        CONSTRAINT chk_max_attempts CHECK (max_attempts > 0 AND max_attempts <= 10),
        CONSTRAINT chk_current_attempt CHECK (current_attempt >= 0 AND current_attempt <= max_attempts)
      )
    `);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_rides_status ON rides(status)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_rides_rider ON rides(rider_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_rides_assigned_driver ON rides(assigned_driver_id) WHERE assigned_driver_id IS NOT NULL`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_rides_status_expires ON rides(status, expires_at) WHERE status NOT IN ('ASSIGNED', 'CANCELLED', 'FAILED', 'EXPIRED')`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_rides_created_at ON rides(created_at DESC)`);

    // Create ride_assignments table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS ride_assignments (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        ride_id UUID NOT NULL REFERENCES rides(id),
        driver_id UUID NOT NULL REFERENCES drivers(id),
        attempt_number INTEGER NOT NULL,
        assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        responded_at TIMESTAMPTZ,
        distance_to_pickup_km NUMERIC(6, 3),
        estimated_arrival_seconds INTEGER,
        status assignment_status NOT NULL DEFAULT 'PENDING',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT uq_ride_assignment_ride UNIQUE (ride_id)
      )
    `);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_ride_assignments_driver ON ride_assignments(driver_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_ride_assignments_status ON ride_assignments(status)`);

    // Create allocation_attempts table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS allocation_attempts (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        ride_id UUID NOT NULL REFERENCES rides(id),
        attempt_number INTEGER NOT NULL,
        status attempt_status NOT NULL DEFAULT 'IN_PROGRESS',
        drivers_notified UUID[] NOT NULL DEFAULT '{}',
        drivers_responded UUID[] NOT NULL DEFAULT '{}',
        search_radius_km NUMERIC(5, 2) NOT NULL,
        started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        expires_at TIMESTAMPTZ NOT NULL,
        completed_at TIMESTAMPTZ,
        failure_reason TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT uq_allocation_attempt UNIQUE (ride_id, attempt_number),
        CONSTRAINT chk_attempt_number CHECK (attempt_number > 0)
      )
    `);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_allocation_attempts_ride ON allocation_attempts(ride_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_allocation_attempts_status ON allocation_attempts(status) WHERE status = 'IN_PROGRESS'`);

    // Create acceptance_requests table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS acceptance_requests (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        ride_id UUID NOT NULL REFERENCES rides(id),
        driver_id UUID NOT NULL REFERENCES drivers(id),
        attempt_number INTEGER NOT NULL,
        idempotency_key VARCHAR(255) NOT NULL,
        outcome acceptance_outcome NOT NULL,
        processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        latency_ms INTEGER,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT uq_idempotency_key UNIQUE (idempotency_key),
        CONSTRAINT uq_acceptance_ride_driver UNIQUE (ride_id, driver_id, attempt_number)
      )
    `);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_acceptance_requests_ride ON acceptance_requests(ride_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_acceptance_requests_driver ON acceptance_requests(driver_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_acceptance_requests_outcome ON acceptance_requests(outcome)`);

    // Create driver_notifications table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS driver_notifications (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        ride_id UUID NOT NULL REFERENCES rides(id),
        driver_id UUID NOT NULL REFERENCES drivers(id),
        attempt_number INTEGER NOT NULL,
        type notification_type NOT NULL DEFAULT 'RIDE_OFFER',
        status notification_status NOT NULL DEFAULT 'PENDING',
        sent_at TIMESTAMPTZ,
        delivered_at TIMESTAMPTZ,
        responded_at TIMESTAMPTZ,
        expires_at TIMESTAMPTZ NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT uq_notification_ride_driver_attempt UNIQUE (ride_id, driver_id, attempt_number)
      )
    `);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_notifications_ride ON driver_notifications(ride_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_notifications_driver_status ON driver_notifications(driver_id, status)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_notifications_expires ON driver_notifications(expires_at) WHERE status IN ('PENDING', 'SENT')`);

    // Create audit_logs table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        entity_type VARCHAR(50) NOT NULL,
        entity_id UUID NOT NULL,
        action VARCHAR(100) NOT NULL,
        previous_state JSONB,
        new_state JSONB NOT NULL,
        performed_by UUID,
        correlation_id VARCHAR(255) NOT NULL,
        metadata JSONB DEFAULT '{}',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity_type, entity_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_audit_correlation ON audit_logs(correlation_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_audit_created_at ON audit_logs(created_at DESC)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_logs(action)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS audit_logs`);
    await queryRunner.query(`DROP TABLE IF EXISTS driver_notifications`);
    await queryRunner.query(`DROP TABLE IF EXISTS acceptance_requests`);
    await queryRunner.query(`DROP TABLE IF EXISTS allocation_attempts`);
    await queryRunner.query(`DROP TABLE IF EXISTS ride_assignments`);
    await queryRunner.query(`DROP TABLE IF EXISTS rides`);
    await queryRunner.query(`DROP TABLE IF EXISTS drivers`);
    await queryRunner.query(`DROP TYPE IF EXISTS notification_type`);
    await queryRunner.query(`DROP TYPE IF EXISTS notification_status`);
    await queryRunner.query(`DROP TYPE IF EXISTS acceptance_outcome`);
    await queryRunner.query(`DROP TYPE IF EXISTS attempt_status`);
    await queryRunner.query(`DROP TYPE IF EXISTS assignment_status`);
    await queryRunner.query(`DROP TYPE IF EXISTS vehicle_type`);
    await queryRunner.query(`DROP TYPE IF EXISTS ride_status`);
    await queryRunner.query(`DROP TYPE IF EXISTS driver_status`);
  }
}
