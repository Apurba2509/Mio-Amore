/**
 * The way from one person to the other, worked out on the phone. The streets
 * come from the same map tiles that are drawn on the screen, so no route
 * service ever learns where the two of you are.
 */
import type { Street } from './mvt';

export interface Place {
  lat: number;
  lng: number;
}
export type Mode = 'foot' | 'car';
export interface Way {
  /** lng, lat pairs, ready to be drawn. */
  line: [number, number][];
  meters: number;
  seconds: number;
}

export const ZOOM = 14;
const E = 4096;
const WORLD = 2 ** ZOOM * E;

export const toWorld = (p: Place): [number, number] => {
  const s = Math.sin((p.lat * Math.PI) / 180);
  return [((p.lng + 180) / 360) * WORLD, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * WORLD];
};
export const toPlace = (x: number, y: number): [number, number] => {
  const n = Math.PI - (2 * Math.PI * y) / WORLD;
  return [(x / WORLD) * 360 - 180, (180 / Math.PI) * Math.atan(Math.sinh(n))];
};
const metersPerUnit = (lat: number) => (40_075_016.686 * Math.cos((lat * Math.PI) / 180)) / WORLD;

/** The tiles along the line between two places, and one more on each side. */
export function tilesBetween(a: Place, b: Place): { x: number; y: number }[] {
  const [ax, ay] = toWorld(a).map((v) => v / E);
  const [bx, by] = toWorld(b).map((v) => v / E);
  const seen = new Map<string, { x: number; y: number }>();
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 4));
  for (let i = 0; i <= n; i++) {
    const [x, y] = [ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n];
    // Six tenths of a tile of room: enough to go round a block or find the bridge.
    for (const dx of [-0.6, 0, 0.6]) for (const dy of [-0.6, 0, 0.6]) {
      const t = { x: Math.floor(x + dx), y: Math.floor(y + dy) };
      seen.set(`${t.x}/${t.y}`, t);
    }
  }
  return [...seen.values()];
}

/** Metres a second, roughly as a town really is, with its lights and corners. */
const DRIVE: Record<string, number> = { motorway: 27, trunk: 19, primary: 11.5, secondary: 10, tertiary: 8.6, minor: 6.4, busway: 0, service: 3.6 };
const WALK = 1.32;
const NOT_ON_FOOT = new Set(['motorway', 'trunk', 'rail', 'transit', 'ferry', 'aerialway', 'raceway', 'motorway_construction', 'busway']);
function pace(s: Street, mode: Mode): number {
  if (/construction/.test(s.kind)) return 0;
  if (mode === 'car') return DRIVE[s.kind] ?? 0;
  if (NOT_ON_FOOT.has(s.kind)) return 0;
  return s.sub === 'steps' ? 0.7 : WALK;
}

const KEY = 2 ** 27;

class Heap {
  private k: number[] = [];
  private v: number[] = [];
  get size() {
    return this.k.length;
  }
  push(key: number, val: number) {
    let i = this.k.length;
    this.k.push(key);
    this.v.push(val);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.k[p] <= key) break;
      this.k[i] = this.k[p];
      this.v[i] = this.v[p];
      i = p;
    }
    this.k[i] = key;
    this.v[i] = val;
  }
  pop(): number {
    const top = this.v[0];
    const key = this.k.pop()!;
    const val = this.v.pop()!;
    const n = this.k.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && this.k[c + 1] < this.k[c]) c++;
        if (this.k[c] >= key) break;
        this.k[i] = this.k[c];
        this.v[i] = this.v[c];
        i = c;
      }
      this.k[i] = key;
      this.v[i] = val;
    }
    return top;
  }
}

/** Streets become corners and the pieces between them. */
export class Net {
  private ids = new Map<number, number>();
  private xs: number[] = [];
  private ys: number[] = [];
  /** Where one tile ends the next begins: the same street, cut in two. */
  private seams = new Map<string, number>();
  private from: number[] = [];
  private to: number[] = [];
  private secs: number[] = [];
  private len: number[] = [];
  private back: boolean[] = [];

  constructor(readonly mode: Mode) {}

  private node(x: number, y: number): number {
    const k = x * KEY + y;
    let n = this.ids.get(k);
    if (n === undefined) {
      n = this.xs.length;
      this.ids.set(k, n);
      this.xs.push(x);
      this.ys.push(y);
    }
    return n;
  }

  /** A corner exactly on the seam. Rounding on the two sides may differ by a hair, so near is the same. */
  private seam(x: number, y: number, upright: boolean): number {
    const line = Math.round(upright ? x : y);
    const pos = upright ? y : x;
    const cell = Math.round(pos / 5);
    for (const c of [cell, cell - 1, cell + 1]) {
      const n = this.seams.get(`${upright ? 'v' : 'h'}${line}:${c}`);
      if (n !== undefined && Math.abs((upright ? this.ys[n] : this.xs[n]) - pos) <= 6) return n;
    }
    const n = this.node(Math.round(x), Math.round(y));
    this.seams.set(`${upright ? 'v' : 'h'}${line}:${cell}`, n);
    return n;
  }

  private edge(a: number, b: number, speed: number, oneway: number, mpu: number) {
    if (a === b) return;
    const m = Math.hypot(this.xs[a] - this.xs[b], this.ys[a] - this.ys[b]) * mpu;
    const [f, t] = oneway < 0 ? [b, a] : [a, b];
    this.from.push(f);
    this.to.push(t);
    this.len.push(m);
    this.secs.push(m / speed);
    this.back.push(oneway === 0);
  }

  add(tx: number, ty: number, streets: readonly Street[]) {
    const [ox, oy] = [tx * E, ty * E];
    const mpu = metersPerUnit(toPlace(ox, oy + E / 2)[1]);
    for (const s of streets) {
      const speed = pace(s, this.mode);
      if (!speed) continue;
      const oneway = this.mode === 'car' ? s.oneway : 0;
      let last: number | undefined;
      for (let i = 0; i + 3 < s.pts.length; i += 2) {
        const [x0, y0, x1, y1] = [s.pts[i], s.pts[i + 1], s.pts[i + 2], s.pts[i + 3]];
        // Tiles overlap a little. Only what lies inside this one is taken from it.
        let [t0, t1] = [0, 1];
        const [dx, dy] = [x1 - x0, y1 - y0];
        let [e0, e1] = [0, 0];
        let out = false;
        for (const [d, lo, hi, side] of [[dx, -x0, E - x0, 1], [dy, -y0, E - y0, 2]] as const) {
          if (d === 0) {
            if (lo > 0 || hi < 0) out = true;
            continue;
          }
          const [a, b] = d > 0 ? [lo / d, hi / d] : [hi / d, lo / d];
          if (a > t0) [t0, e0] = [a, side];
          if (b < t1) [t1, e1] = [b, side];
        }
        if (out || t0 >= t1) {
          last = undefined;
          continue;
        }
        const at = (t: number, e: number) => {
          const [x, y] = [x0 + dx * t, y0 + dy * t];
          return e ? this.seam(ox + x, oy + y, e === 1) : this.onEdge(ox, oy, x, y);
        };
        const a: number = t0 === 0 && last !== undefined ? last : at(t0, e0);
        const b: number = at(t1, e1);
        this.edge(a, b, speed, oneway, mpu);
        last = t1 === 1 ? b : undefined;
      }
    }
  }
  /** A corner that happens to lie right on the seam belongs to both tiles too. */
  private onEdge(ox: number, oy: number, x: number, y: number): number {
    if (x === 0 || x === E) return this.seam(ox + x, oy + y, true);
    if (y === 0 || y === E) return this.seam(ox + x, oy + y, false);
    return this.node(ox + x, oy + y);
  }

  /** Undefined when there is no way, or the map knows no street near one of you. */
  route(a: Place, b: Place): Way | undefined {
    const n = this.xs.length;
    if (!n) return undefined;
    const m = this.from.length;
    const mpu = metersPerUnit((a.lat + b.lat) / 2);

    // Which corners hang together at all.
    const up = Int32Array.from({ length: n }, (_, i) => i);
    const root = (i: number) => {
      let r = i;
      while (up[r] !== r) r = up[r] = up[up[r]];
      return r;
    };
    for (let i = 0; i < m; i++) up[root(this.from[i])] = root(this.to[i]);

    // The nearest spots on a street, for each of you.
    const near = (p: Place) => {
      const [px, py] = toWorld(p);
      const all: { e: number; t: number; d: number; x: number; y: number }[] = [];
      for (let e = 0; e < m; e++) {
        const [x0, y0] = [this.xs[this.from[e]], this.ys[this.from[e]]];
        const [dx, dy] = [this.xs[this.to[e]] - x0, this.ys[this.to[e]] - y0];
        const t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy)));
        const [x, y] = [x0 + dx * t, y0 + dy * t];
        const d = Math.hypot(x - px, y - py) * mpu;
        if (d < 500) all.push({ e, t, d, x, y });
      }
      return all.sort((p1, p2) => p1.d - p2.d);
    };
    // Several streets near each of you are tried at once: the nearest one may be a
    // courtyard nobody can leave, or a one-way street that leads the wrong way.
    const here = new Set(near(a).map((c) => root(this.from[c.e])));
    const both = new Set(near(b).map((c) => root(this.from[c.e])).filter((r) => here.has(r)));
    const few = (p: Place) => {
      const all = near(p).filter((c) => both.has(root(this.from[c.e])));
      return all.filter((c) => c.d <= all[0].d + 160).slice(0, 30);
    };
    const [na, nb] = [few(a), few(b)];
    if (!na.length || !nb.length) return undefined;

    const start = new Int32Array(n).fill(-1);
    const next: number[] = [];
    const list: number[] = [];
    const link = (node: number, e: number) => {
      next.push(start[node]);
      list.push(e);
      start[node] = next.length - 1;
    };
    for (let e = 0; e < m; e++) {
      link(this.from[e], e);
      if (this.back[e]) link(this.to[e], e);
    }

    const cost = new Float64Array(n).fill(Infinity);
    /** The corner before, or below zero: minus one minus the spot where it began. */
    const came = new Int32Array(n).fill(-1);
    const heap = new Heap();
    const [gx, gy] = toWorld(b);
    const fast = this.mode === 'foot' ? WALK : 27;
    const guess = (i: number) => (Math.hypot(this.xs[i] - gx, this.ys[i] - gy) * mpu) / fast;
    const open = (i: number, c: number, by: number) => {
      if (c >= cost[i]) return;
      cost[i] = c;
      came[i] = by;
      heap.push(c + guess(i), i);
    };
    na.forEach((s, k) => {
      const door = s.d / WALK;
      open(this.to[s.e], door + this.secs[s.e] * (1 - s.t), -1 - k);
      if (this.back[s.e]) open(this.from[s.e], door + this.secs[s.e] * s.t, -1 - k);
    });
    /** From which corners the other door can be reached, and what that still takes. */
    const goals = new Map<number, { k: number; c: number }>();
    const goal = (i: number, k: number, c: number) => {
      if (c < (goals.get(i)?.c ?? Infinity)) goals.set(i, { k, c });
    };
    let end = Infinity;
    let through = -1;
    let [s, g] = [na[0], nb[0]];
    nb.forEach((q, k) => {
      const door = q.d / WALK;
      goal(this.from[q.e], k, door + this.secs[q.e] * q.t);
      if (this.back[q.e]) goal(this.to[q.e], k, door + this.secs[q.e] * (1 - q.t));
      // Straight there on the same piece of street.
      for (const p of na) {
        const c = p.d / WALK + door + this.secs[q.e] * Math.abs(q.t - p.t);
        if (p.e === q.e && (this.back[p.e] || q.t >= p.t) && c < end) [end, s, g] = [c, p, q];
      }
    });
    const done = new Uint8Array(n);
    while (heap.size) {
      const i = heap.pop();
      if (done[i]) continue;
      done[i] = 1;
      if (cost[i] + guess(i) >= end) break;
      const there = goals.get(i);
      if (there && cost[i] + there.c < end) [end, through, g] = [cost[i] + there.c, i, nb[there.k]];
      for (let l = start[i]; l >= 0; l = next[l]) {
        const e = list[l];
        const o = this.from[e] === i ? this.to[e] : this.from[e];
        if (!done[o]) open(o, cost[i] + this.secs[e], i);
      }
    }
    if (end === Infinity) return undefined;
    const pts: [number, number][] = [[g.x, g.y]];
    for (let i = through; i >= 0; i = came[i]) {
      pts.push([this.xs[i], this.ys[i]]);
      if (came[i] < 0) s = na[-1 - came[i]];
    }
    pts.push([s.x, s.y]);
    pts.reverse();
    let meters = 0;
    for (let i = 1; i < pts.length; i++) meters += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) * mpu;
    // From the door to the street, and from the street to the other door.
    const doors = s.d + g.d;
    return { line: [[a.lng, a.lat], ...pts.map(([x, y]) => toPlace(x, y)), [b.lng, b.lat]], meters: meters + doors, seconds: end };
  }
}
