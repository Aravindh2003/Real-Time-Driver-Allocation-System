export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface GeoPointWithDistance extends GeoPoint {
  distanceKm: number;
}

export interface DriverGeoResult {
  driverId: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
}
