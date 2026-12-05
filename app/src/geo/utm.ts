// UTM ↔ geographic (Krüger series, as in Karney 2011, to order n⁴: well under 1 mm inside a UTM zone).
// Thai surveys and title deeds use UTM zone 47N (Bangkok sits just east of its 99°E central meridian).
// Older deeds use the Indian 1975 datum (Everest 1830 ellipsoid) rather than WGS 84; the two differ by
// roughly 300–400 m on the ground in Bangkok, so the datum must be chosen explicitly.

export interface Ellipsoid { a: number; f: number }
export const WGS84: Ellipsoid = { a: 6378137, f: 1 / 298.257223563 };
/** Everest 1830 (1937 adjustment), the ellipsoid of Indian 1975. */
export const EVEREST_1830: Ellipsoid = { a: 6377276.345, f: 1 / 300.8017 };

const K0 = 0.9996, FE = 500000;
const rad = Math.PI / 180;

function series(e: Ellipsoid) {
  const n = e.f / (2 - e.f);
  const n2 = n * n, n3 = n2 * n, n4 = n3 * n;
  const A = (e.a / (1 + n)) * (1 + n2 / 4 + n4 / 64);
  const alpha = [n / 2 - (2 / 3) * n2 + (5 / 16) * n3 + (41 / 180) * n4, (13 / 48) * n2 - (3 / 5) * n3 + (557 / 1440) * n4, (61 / 240) * n3 - (103 / 140) * n4, (49561 / 161280) * n4];
  const beta = [n / 2 - (2 / 3) * n2 + (37 / 96) * n3 - (1 / 360) * n4, (1 / 48) * n2 + (1 / 15) * n3 - (437 / 1440) * n4, (17 / 480) * n3 - (37 / 840) * n4, (4397 / 161280) * n4];
  const delta = [2 * n - (2 / 3) * n2 - 2 * n3 + (116 / 45) * n4, (7 / 3) * n2 - (8 / 5) * n3 - (227 / 45) * n4, (56 / 15) * n3 - (136 / 35) * n4, (4279 / 630) * n4];
  return { n, A, alpha, beta, delta, e: Math.sqrt(e.f * (2 - e.f)) };
}

/** Geographic (degrees) → UTM easting/northing (metres) in `zone`, northern hemisphere. */
export function toUtm(lat: number, lng: number, zone = 47, ell: Ellipsoid = WGS84): [number, number] {
  const { A, alpha, e } = series(ell);
  const lam0 = ((zone - 1) * 6 - 180 + 3) * rad;
  const phi = lat * rad, lam = lng * rad - lam0;
  const t = Math.sinh(Math.atanh(Math.sin(phi)) - e * Math.atanh(e * Math.sin(phi)));
  const xi1 = Math.atan2(t, Math.cos(lam)), eta1 = Math.atanh(Math.sin(lam) / Math.sqrt(1 + t * t));
  let xi = xi1, eta = eta1;
  for (let j = 1; j <= 4; j++) { xi += alpha[j - 1] * Math.sin(2 * j * xi1) * Math.cosh(2 * j * eta1); eta += alpha[j - 1] * Math.cos(2 * j * xi1) * Math.sinh(2 * j * eta1); }
  return [FE + K0 * A * eta, K0 * A * xi];
}

/** UTM easting/northing (metres), northern hemisphere → geographic [lat, lng] in degrees on the same ellipsoid. */
export function fromUtm(E: number, N: number, zone = 47, ell: Ellipsoid = WGS84): [number, number] {
  const { A, beta, delta } = series(ell);
  const lam0 = ((zone - 1) * 6 - 180 + 3) * rad;
  const xi1 = N / (K0 * A), eta1 = (E - FE) / (K0 * A);
  let xi = xi1, eta = eta1;
  for (let j = 1; j <= 4; j++) { xi -= beta[j - 1] * Math.sin(2 * j * xi1) * Math.cosh(2 * j * eta1); eta -= beta[j - 1] * Math.cos(2 * j * xi1) * Math.sinh(2 * j * eta1); }
  const chi = Math.asin(Math.sin(xi) / Math.cosh(eta));
  let phi = chi;
  for (let j = 1; j <= 4; j++) phi += delta[j - 1] * Math.sin(2 * j * chi);
  const lam = lam0 + Math.atan2(Math.sinh(eta), Math.cos(xi));
  return [phi / rad, lam / rad];
}

/**
 * Indian 1975 → WGS 84, 3-parameter geocentric shift (EPSG:1304, "Indian 1975 to WGS 84 (1)",
 * Thailand, published accuracy ≈ 3 m): ΔX = +210, ΔY = +814, ΔZ = +289 m.
 * Good enough to place a plot on a basemap; not a survey-grade transformation.
 */
const SHIFT_INDIAN1975: [number, number, number] = [210, 814, 289];

function toEcef(lat: number, lng: number, ell: Ellipsoid): [number, number, number] {
  const e2 = ell.f * (2 - ell.f), p = lat * rad, l = lng * rad;
  const Nn = ell.a / Math.sqrt(1 - e2 * Math.sin(p) ** 2);
  return [Nn * Math.cos(p) * Math.cos(l), Nn * Math.cos(p) * Math.sin(l), Nn * (1 - e2) * Math.sin(p)];
}
function fromEcef(x: number, y: number, z: number, ell: Ellipsoid): [number, number] {
  const e2 = ell.f * (2 - ell.f), lng = Math.atan2(y, x), pp = Math.hypot(x, y);
  let lat = Math.atan2(z, pp * (1 - e2));
  for (let i = 0; i < 6; i++) { const Nn = ell.a / Math.sqrt(1 - e2 * Math.sin(lat) ** 2); lat = Math.atan2(z + e2 * Nn * Math.sin(lat), pp); }
  return [lat / rad, lng / rad];
}

export type UtmDatum = 'WGS84' | 'Indian1975';

/** UTM 47N on the chosen datum → WGS 84 [lng, lat] (the map's order). */
export function utm47ToLngLat(E: number, N: number, datum: UtmDatum = 'WGS84'): [number, number] {
  if (datum === 'WGS84') { const [lat, lng] = fromUtm(E, N, 47, WGS84); return [lng, lat]; }
  const [lat0, lng0] = fromUtm(E, N, 47, EVEREST_1830);
  const [x, y, z] = toEcef(lat0, lng0, EVEREST_1830);
  const [lat, lng] = fromEcef(x + SHIFT_INDIAN1975[0], y + SHIFT_INDIAN1975[1], z + SHIFT_INDIAN1975[2], WGS84);
  return [lng, lat];
}
