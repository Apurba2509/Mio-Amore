/** Fetches the streets between the two of you and works out the way, here on the phone. */
import { streets } from '@/lib/mvt';
import { type Mode, Net, type Place, tilesBetween, type Way, ZOOM } from '@/lib/ways';

import { SOURCE } from './style';

/** Further than this, and the streets alone would be too much to load over the phone's connection. */
export const FURTHEST_KM = 14;

let address: Promise<string> | undefined;
const where = () =>
  (address ??= fetch(SOURCE)
    .then((r) => r.json() as Promise<{ tiles: string[] }>)
    .then((j) => j.tiles[0])
    .catch((e) => {
      address = undefined;
      throw e;
    }));

const kept = new Map<string, Promise<ReturnType<typeof streets>>>();
function tile(x: number, y: number) {
  const k = `${x}/${y}`;
  let p = kept.get(k);
  if (!p) {
    p = where()
      .then((u) => fetch(u.replace('{z}', String(ZOOM)).replace('{x}', String(x)).replace('{y}', String(y))))
      .then(async (r) => (r.ok ? streets(new Uint8Array(await r.arrayBuffer())) : { extent: 4096, streets: [] }));
    p.catch(() => kept.delete(k));
    kept.set(k, p);
    if (kept.size > 60) kept.delete(kept.keys().next().value!);
  }
  return p;
}
const breathe = () => new Promise((ok) => setTimeout(ok, 0));

export async function findWay(a: Place, b: Place, mode: Mode): Promise<Way | undefined> {
  const need = tilesBetween(a, b);
  const all = await Promise.all(need.map((t) => tile(t.x, t.y).then((s) => ({ ...t, ...s }))));
  const net = new Net(mode);
  for (const t of all) {
    net.add(t.x, t.y, t.streets);
    await breathe(); // the otters keep moving meanwhile
  }
  return net.route(a, b);
}
