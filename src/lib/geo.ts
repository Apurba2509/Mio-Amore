export interface Point {
  lat: number;
  lng: number;
}

/** Kilometres between two places, along the ground. */
export function distanceKm(a: Point, b: Point): number {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Phones are only sure to within some metres, so do not pretend otherwise. */
export function distanceText(km: number): string {
  if (km < 0.12) return 'Right next to each other';
  if (km < 1) return `${Math.round((km * 1000) / 50) * 50} m apart`;
  if (km < 10) return `${km.toFixed(1)} km apart`;
  return `${Math.round(km).toLocaleString('en')} km apart`;
}

/** 0 = side by side, 1 = the far ends of the bay. Grows slowly: 3 km and 3,000 km both fit. */
export function apartness(km: number | undefined): number {
  if (km === undefined) return 0.16;
  if (km < 0.15) return 0;
  return Math.min(1, 0.08 + 0.92 * (Math.log10(km / 0.15) / Math.log10(4000 / 0.15)) ** 1.3);
}
