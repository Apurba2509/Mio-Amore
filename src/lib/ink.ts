/** Drawings as movements of a hand: small to send, and they can be drawn again. */
import type { Drawing } from '@/data/types';

/** As much as one drawing may hold: enough for ten busy minutes, and it still fits in one message. */
export const MOST = 9000;

/** x, y, x, y ... on a sheet 1000 wide, to a beginning and small steps. Points that hardly move are left out. */
export function pack(points: readonly number[], least = 5): number[] {
  if (points.length < 2) return [];
  let [x, y] = [Math.round(points[0]), Math.round(points[1])];
  const out = [x, y];
  for (let i = 2; i < points.length; i += 2) {
    const [nx, ny] = [Math.round(points[i]), Math.round(points[i + 1])];
    if (Math.hypot(nx - x, ny - y) < least && i < points.length - 2) continue;
    if (nx === x && ny === y) continue;
    out.push(nx - x, ny - y);
    [x, y] = [nx, ny];
  }
  return out;
}

export function unpack(p: readonly number[]): number[] {
  const out = [p[0] ?? 0, p[1] ?? 0];
  for (let i = 2; i + 1 < p.length; i += 2) out.push(out[i - 2] + p[i], out[i - 1] + p[i + 1]);
  return out;
}

/** A soft line through the points. One point alone becomes a dot. */
export function line(pts: readonly number[]): string {
  if (pts.length < 4) return `M${pts[0]} ${pts[1]}l0.1 0`;
  let d = `M${pts[0]} ${pts[1]}`;
  for (let i = 2; i + 3 < pts.length; i += 2) d += `Q${pts[i]} ${pts[i + 1]} ${((pts[i] + pts[i + 2]) / 2).toFixed(1)} ${((pts[i + 1] + pts[i + 3]) / 2).toFixed(1)}`;
  return `${d}L${pts[pts.length - 2]} ${pts[pts.length - 1]}`;
}

export function long(pts: readonly number[]): number {
  let n = 0;
  for (let i = 2; i + 1 < pts.length; i += 2) n += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
  return Math.max(1, n);
}

export const weight = (d: Drawing) => d.s.reduce((n, s) => n + s.p.length, 0);
