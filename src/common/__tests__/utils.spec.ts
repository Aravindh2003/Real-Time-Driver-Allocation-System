import {
  haversineDistanceKm,
  isValidLatitude,
  isValidLongitude,
  isValidGeoPoint,
  estimateArrivalSeconds,
} from '@common/utils/geo.util';
import { calculateBackoffMs, calculateExpandedRadius } from '@common/utils/retry.util';
import { isExpired, addMs, msUntilExpiry } from '@common/utils/time.util';
import { isValidUuid, generateUuid } from '@common/utils/uuid.util';

describe('Geo Utilities', () => {
  describe('haversineDistanceKm', () => {
    it('should return 0 for same point', () => {
      const point = { latitude: 40.7128, longitude: -74.006 };
      expect(haversineDistanceKm(point, point)).toBeCloseTo(0, 5);
    });

    it('should calculate distance between NYC and LA', () => {
      const nyc = { latitude: 40.7128, longitude: -74.006 };
      const la = { latitude: 34.0522, longitude: -118.2437 };
      const distance = haversineDistanceKm(nyc, la);
      expect(distance).toBeGreaterThan(3900);
      expect(distance).toBeLessThan(4000);
    });

    it('should calculate short distance correctly', () => {
      const p1 = { latitude: 40.7128, longitude: -74.006 };
      const p2 = { latitude: 40.7228, longitude: -74.006 };
      const distance = haversineDistanceKm(p1, p2);
      expect(distance).toBeGreaterThan(1);
      expect(distance).toBeLessThan(2);
    });
  });

  describe('isValidLatitude', () => {
    it('should accept valid latitudes', () => {
      expect(isValidLatitude(0)).toBe(true);
      expect(isValidLatitude(90)).toBe(true);
      expect(isValidLatitude(-90)).toBe(true);
      expect(isValidLatitude(45.5)).toBe(true);
    });

    it('should reject invalid latitudes', () => {
      expect(isValidLatitude(91)).toBe(false);
      expect(isValidLatitude(-91)).toBe(false);
      expect(isValidLatitude(180)).toBe(false);
    });
  });

  describe('isValidLongitude', () => {
    it('should accept valid longitudes', () => {
      expect(isValidLongitude(0)).toBe(true);
      expect(isValidLongitude(180)).toBe(true);
      expect(isValidLongitude(-180)).toBe(true);
    });

    it('should reject invalid longitudes', () => {
      expect(isValidLongitude(181)).toBe(false);
      expect(isValidLongitude(-181)).toBe(false);
    });
  });

  describe('isValidGeoPoint', () => {
    it('should validate correct points', () => {
      expect(isValidGeoPoint({ latitude: 40.7128, longitude: -74.006 })).toBe(true);
    });

    it('should reject invalid points', () => {
      expect(isValidGeoPoint({ latitude: 91, longitude: 0 })).toBe(false);
      expect(isValidGeoPoint({ latitude: 0, longitude: 181 })).toBe(false);
    });
  });

  describe('estimateArrivalSeconds', () => {
    it('should estimate 120s for 1km at 30km/h', () => {
      expect(estimateArrivalSeconds(1, 30)).toBe(120);
    });

    it('should estimate correctly for 5km', () => {
      expect(estimateArrivalSeconds(5, 30)).toBe(600);
    });
  });
});

describe('Retry Utilities', () => {
  describe('calculateBackoffMs', () => {
    it('should return base value for first attempt', () => {
      const result = calculateBackoffMs(1, 5000, 1.5, 30000);
      expect(result).toBeGreaterThanOrEqual(5000);
      expect(result).toBeLessThan(6000); // base + max jitter
    });

    it('should apply multiplier for subsequent attempts', () => {
      const result = calculateBackoffMs(2, 5000, 1.5, 30000);
      expect(result).toBeGreaterThanOrEqual(7500);
      expect(result).toBeLessThan(8500);
    });

    it('should cap at maxMs', () => {
      const result = calculateBackoffMs(10, 5000, 2, 30000);
      expect(result).toBeLessThanOrEqual(30000);
    });
  });

  describe('calculateExpandedRadius', () => {
    it('should return base radius for first attempt', () => {
      expect(calculateExpandedRadius(5, 1, 2, 20)).toBe(5);
    });

    it('should expand radius for second attempt', () => {
      expect(calculateExpandedRadius(5, 2, 2, 20)).toBe(7);
    });

    it('should cap at max radius', () => {
      expect(calculateExpandedRadius(5, 10, 2, 20)).toBe(20);
    });
  });
});

describe('Time Utilities', () => {
  describe('isExpired', () => {
    it('should return true for past dates', () => {
      const past = new Date(Date.now() - 1000);
      expect(isExpired(past)).toBe(true);
    });

    it('should return false for future dates', () => {
      const future = new Date(Date.now() + 60000);
      expect(isExpired(future)).toBe(false);
    });
  });

  describe('addMs', () => {
    it('should add milliseconds to date', () => {
      const date = new Date('2024-01-01T00:00:00Z');
      const result = addMs(date, 5000);
      expect(result.getTime() - date.getTime()).toBe(5000);
    });
  });

  describe('msUntilExpiry', () => {
    it('should return 0 for expired dates', () => {
      const past = new Date(Date.now() - 1000);
      expect(msUntilExpiry(past)).toBe(0);
    });

    it('should return positive value for future dates', () => {
      const future = new Date(Date.now() + 5000);
      const result = msUntilExpiry(future);
      expect(result).toBeGreaterThan(4000);
      expect(result).toBeLessThanOrEqual(5000);
    });
  });
});

describe('UUID Utilities', () => {
  describe('generateUuid', () => {
    it('should generate valid UUIDs', () => {
      const id = generateUuid();
      expect(isValidUuid(id)).toBe(true);
    });

    it('should generate unique values', () => {
      const ids = new Set(Array.from({ length: 100 }, () => generateUuid()));
      expect(ids.size).toBe(100);
    });
  });

  describe('isValidUuid', () => {
    it('should validate correct UUIDs', () => {
      expect(isValidUuid('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
    });

    it('should reject invalid strings', () => {
      expect(isValidUuid('not-a-uuid')).toBe(false);
      expect(isValidUuid('')).toBe(false);
      expect(isValidUuid('12345')).toBe(false);
    });
  });
});
