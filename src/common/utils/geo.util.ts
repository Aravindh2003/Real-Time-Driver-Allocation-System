import { GEO_DEFAULTS } from '@common/constants';
import { GeoPoint } from '@common/types';

export function haversineDistanceKm(point1: GeoPoint, point2: GeoPoint): number {
  const toRad = (deg: number): number => (deg * Math.PI) / 180;

  const dLat = toRad(point2.latitude - point1.latitude);
  const dLon = toRad(point2.longitude - point1.longitude);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(point1.latitude)) *
      Math.cos(toRad(point2.latitude)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return GEO_DEFAULTS.EARTH_RADIUS_KM * c;
}

export function isValidLatitude(lat: number): boolean {
  return lat >= GEO_DEFAULTS.MIN_LATITUDE && lat <= GEO_DEFAULTS.MAX_LATITUDE;
}

export function isValidLongitude(lng: number): boolean {
  return lng >= GEO_DEFAULTS.MIN_LONGITUDE && lng <= GEO_DEFAULTS.MAX_LONGITUDE;
}

export function isValidGeoPoint(point: GeoPoint): boolean {
  return isValidLatitude(point.latitude) && isValidLongitude(point.longitude);
}

export function estimateArrivalSeconds(distanceKm: number, avgSpeedKmh = 30): number {
  return Math.ceil((distanceKm / avgSpeedKmh) * 3600);
}
