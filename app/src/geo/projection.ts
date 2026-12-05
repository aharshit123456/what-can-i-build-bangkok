// Local metric frame (east, north, up) around a fixed origin, built on Web Mercator so that it
// matches MapLibre's own coordinate system exactly (the three.js layer uses the same maths).
// Pure: no MapLibre import, so it runs in Vitest.

export type LngLat = [number, number];
export type Vec2 = [number, number];

const EARTH_RADIUS = 6371008.8; // MapLibre's value
const EARTH_CIRCUMFERENCE = 2 * Math.PI * EARTH_RADIUS;

export function mercX(lng: number): number {
  return (180 + lng) / 360;
}
export function mercY(lat: number): number {
  return (180 - (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))) / 360;
}
export function lngFromMercX(x: number): number {
  return x * 360 - 180;
}
export function latFromMercY(y: number): number {
  const y2 = 180 - y * 360;
  return (360 / Math.PI) * Math.atan(Math.exp((y2 * Math.PI) / 180)) - 90;
}
/** Mercator units per metre at latitude (MapLibre's meterInMercatorCoordinateUnits). */
export function mercUnitsPerMetre(lat: number): number {
  return 1 / EARTH_CIRCUMFERENCE / Math.cos((lat * Math.PI) / 180);
}

export class LocalFrame {
  readonly origin: LngLat;
  readonly ox: number;
  readonly oy: number;
  readonly s: number; // mercator units per metre

  constructor(origin: LngLat) {
    this.origin = origin;
    this.ox = mercX(origin[0]);
    this.oy = mercY(origin[1]);
    this.s = mercUnitsPerMetre(origin[1]);
  }
  toLocal([lng, lat]: LngLat): Vec2 {
    return [(mercX(lng) - this.ox) / this.s, (this.oy - mercY(lat)) / this.s];
  }
  toLngLat([x, y]: Vec2): LngLat {
    return [lngFromMercX(this.ox + x * this.s), latFromMercY(this.oy - y * this.s)];
  }
}
