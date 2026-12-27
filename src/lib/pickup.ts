/** Between two searches for the way you both go on walking. This keeps the thread, and the minutes, where the two of you are now. */
import { distanceKm } from './geo';

type Point = [number, number];
interface Spot {
  lat: number;
  lng: number;
}

/** The line from `p` on: what lies behind it is cut off, at the nearest place on the way. */
function from(line: Point[], p: Point): Point[] {
  const kx = Math.cos((p[1] * Math.PI) / 180);
  let best = Infinity;
  let at = 0;
  let q: Point = line[0];
  let gone = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, ay] = [(line[i][0] - p[0]) * kx, line[i][1] - p[1]];
    const [dx, dy] = [(line[i + 1][0] - line[i][0]) * kx, line[i + 1][1] - line[i][1]];
    const l2 = dx * dx + dy * dy;
    const u = l2 ? Math.min(1, Math.max(0, -(ax * dx + ay * dy) / l2)) : 0;
    // Where the way comes past here twice, the earlier time counts.
    const d = Math.hypot(ax + dx * u, ay + dy * u) + gone * 0.02;
    if (d < best) {
      best = d;
      at = i;
      q = [line[i][0] + (line[i + 1][0] - line[i][0]) * u, line[i][1] + (line[i + 1][1] - line[i][1]) * u];
    }
    gone += Math.sqrt(l2);
  }
  return [p, q, ...line.slice(at + 1)];
}

/** The way from a to b, picked up where they are now. */
export function pickUp(line: Point[], a: Spot, b: Spot): Point[] {
  if (line.length < 2) return [[a.lng, a.lat], [b.lng, b.lat]];
  const mine = from(line, [a.lng, a.lat]);
  return from([...mine].reverse(), [b.lng, b.lat]).reverse();
}

export function metersOf(line: Point[]) {
  let m = 0;
  for (let i = 1; i < line.length; i++) m += distanceKm({ lng: line[i - 1][0], lat: line[i - 1][1] }, { lng: line[i][0], lat: line[i][1] }) * 1000;
  return m;
}
