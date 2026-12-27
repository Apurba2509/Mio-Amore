/**
 * Reads the streets out of a vector map tile. Only what is needed to find a way:
 * the "transportation" layer of the OpenMapTiles schema. The format is Mapbox
 * Vector Tile 2, a small protobuf.
 */
export interface Street {
  /** motorway, primary, minor, service, path, rail ... */
  kind: string;
  sub?: string;
  /** 1 forwards only, -1 backwards only. */
  oneway: 0 | 1 | -1;
  /** x, y, x, y ... in tile units. */
  pts: number[];
}

class Reader {
  constructor(readonly b: Uint8Array, public at = 0, public end = b.length) {}
  varint(): number {
    let r = 0;
    let m = 1;
    for (;;) {
      const c = this.b[this.at++];
      r += (c & 127) * m;
      if (c < 128) return r;
      m *= 128;
    }
  }
  /** Field number and wire type. */
  tag(): [number, number] {
    const t = this.varint();
    return [Math.floor(t / 8), t & 7];
  }
  sub(): Reader {
    const n = this.varint();
    const r = new Reader(this.b, this.at, this.at + n);
    this.at += n;
    return r;
  }
  skip(wire: number) {
    if (wire === 0) this.varint();
    else if (wire === 1) this.at += 8;
    else if (wire === 2) this.at += this.varint();
    else if (wire === 5) this.at += 4;
  }
  get more() {
    return this.at < this.end;
  }
  text(): string {
    const r = this.sub();
    let s = '';
    for (let i = r.at; i < r.end; i++) s += String.fromCharCode(r.b[i]);
    return s; // kinds of streets are plain letters
  }
}

const zig = (n: number) => (n % 2 ? -(n + 1) / 2 : n / 2);

function lines(g: Reader): number[][] {
  const out: number[][] = [];
  let [x, y] = [0, 0];
  let now: number[] = [];
  while (g.more) {
    const c = g.varint();
    const id = c & 7;
    for (let n = Math.floor(c / 8); n > 0 && id !== 7; n--) {
      x += zig(g.varint());
      y += zig(g.varint());
      if (id === 1) out.push((now = []));
      now.push(x, y);
    }
  }
  return out.filter((l) => l.length >= 4);
}

export function streets(tile: Uint8Array): { extent: number; streets: Street[] } {
  const t = new Reader(tile);
  while (t.more) {
    const [f, w] = t.tag();
    if (f !== 3) {
      t.skip(w);
      continue;
    }
    const layer = t.sub();
    const keys: string[] = [];
    const values: (string | number)[] = [];
    const features: Reader[] = [];
    let name = '';
    let extent = 4096;
    while (layer.more) {
      const [lf, lw] = layer.tag();
      if (lf === 1) {
        name = layer.text();
        if (name !== 'transportation') break;
      } else if (lf === 2) features.push(layer.sub());
      else if (lf === 3) keys.push(layer.text());
      else if (lf === 4) {
        const v = layer.sub();
        const [vf, vw] = v.tag();
        if (vf === 1) values.push(v.text());
        else if (vf === 6) values.push(zig(v.varint()));
        else if (vw === 0) values.push(v.varint());
        else values.push(0);
      } else if (lf === 5) extent = layer.varint();
      else layer.skip(lw);
    }
    if (name !== 'transportation') continue;
    const out: Street[] = [];
    for (const f2 of features) {
      const a: Record<string, string | number> = {};
      let type = 0;
      let geo: Reader | undefined;
      while (f2.more) {
        const [ff, fw] = f2.tag();
        if (ff === 2) {
          const tags = f2.sub();
          while (tags.more) {
            const k = keys[tags.varint()];
            a[k] = values[tags.varint()];
          }
        } else if (ff === 3) type = f2.varint();
        else if (ff === 4) geo = f2.sub();
        else f2.skip(fw);
      }
      if (type !== 2 || !geo) continue;
      // Negative numbers may arrive as very large ones.
      const one = Number(a.oneway ?? 0);
      const oneway = one === 1 ? 1 : one === 0 ? 0 : -1;
      for (const pts of lines(geo)) out.push({ kind: String(a.class ?? ''), sub: a.subclass ? String(a.subclass) : undefined, oneway, pts });
    }
    return { extent, streets: out };
  }
  return { extent: 4096, streets: [] };
}
