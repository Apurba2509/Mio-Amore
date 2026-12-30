/** The pretend partner answers. Only while somebody is looking around, never in a real account. */
import { live, store } from '@/data';
import { saidAt } from '@/data/receipts';
import type { AnyDoc, DocMap } from '@/data/types';
import { findWay } from '@/features/map/find';
import { distanceKm } from '@/lib/geo';

import { herMove } from './play';
import { DEMO, DEMO_SPOTS } from './seed';

const pick = <A,>(a: readonly A[]) => a[Math.floor(Math.random() * a.length)];
const text = (s: string): DocMap['msg'] => ({ t: 'text', text: s });

function answer(d: DocMap['msg']): DocMap['msg'][] {
  switch (d.t) {
    case 'photo': return [text(pick(['this one goes on the wall', 'who allowed you to look like that', 'mine now']))];
    case 'voice': return [text(pick(['played it three times already', 'say my name again', 'your voice is my favourite app']))];
    case 'sticker': return [{ t: 'sticker', sticker: pick(['loved', 'silly', 'happy', 'shy', 'kiss']) }];
    case 'doodle': return [text(pick(['i am framing this', 'museum quality', 'is that us?']))];
    case 'note': return [{ t: 'note', text: pick(['under the lemon tree. seven.', 'yes. always yes.', 'burn this after reading. (don’t)']) }];
    default:
      if (d.text?.trim().endsWith('?')) return [text(pick(['only if you bring chai', 'yes. obviously yes.', 'ask me again in person', 'come here and find out']))];
      return pick([[text('i am smiling at my phone like an idiot')], [text('say that again')], [text('🥹❤️')], [text('okay but'), text('i miss you')], [text('come over')], [{ t: 'sticker', sticker: 'loved' } as const]]);
  }
}

export function playAmore() {
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const later = (ms: number, f: () => void) => {
    const t = setTimeout(() => {
      timers.delete(t);
      f();
    }, ms);
    timers.add(t);
  };
  const here = (typing: boolean) => live.pretend({ on: true, seen: Date.now(), sharing: -1, spot: { ...spot, at: Date.now() - 40_000 }, ...(typing ? { typing: Date.now() } : {}) });
  live.set({ spot: { ...DEMO_SPOTS.me, at: Date.now() } });
  here(false);
  const beat = setInterval(() => here(false), 40_000);
  // One thought at a time, however fast I play or draw.
  const thinking = new Set<string>();
  const think = (game: string) => {
    if (thinking.has(game)) return;
    thinking.add(game);
    later(1100 + Math.random() * 1100, () => {
      thinking.delete(game);
      if (herMove(game)) think(game);
    });
  };
  // A rocket from me, and a moment later one from her, next to it.
  let mine = 0;
  const sent: [number, number, number][] = [];
  const sky = live.subscribe(() => {
    const n = live.mine.fire?.[0] ?? 0;
    if (n === mine) return;
    const fresh = n > mine;
    mine = n;
    if (fresh) later(700 + Math.random() * 900, () => {
      const [x, y] = live.mine.fire?.[1].at(-1) ?? [500, 400];
      sent.push([Math.max(90, Math.min(910, x + (x > 500 ? -1 : 1) * (150 + Math.random() * 250))), Math.max(150, Math.min(640, y + (Math.random() - 0.5) * 200)), Math.floor(Math.random() * 4)]);
      live.pretend({ ...live.theirs!, fire: [sent.length, sent.slice(-5)] });
    });
  });
  const off = store.onLocal((doc: AnyDoc) => {
    if (doc.by === DEMO.me && !doc.gone && (doc.k === 'game' || doc.k === 'move')) return think(doc.k === 'game' ? doc.id : doc.d.game);
    if (doc.k !== 'msg' || doc.by !== DEMO.me || doc.me || doc.gone || Date.now() - doc.at > 3000) return;
    // On its way, on her phone, read: at the pace of a good connection.
    const told = (got: number, upTo: number) => store.put('seen', { upTo, got }, { id: `seen:${DEMO.them}`, by: DEMO.them });
    const before = store.get<'seen'>(`seen:${DEMO.them}`)?.d.upTo ?? 0;
    later(260, () => store.markClean(doc.id, doc.up));
    later(620, () => told(saidAt(doc), before));
    later(1150, () => told(saidAt(doc), saidAt(doc)));
    later(1300, () => here(true));
    if (doc.d.t !== 'text' && doc.d.t !== 'sticker') later(1600, () => store.put('react', { on: doc.id, e: 'heart' }, { id: `react:${doc.id}:${DEMO.them}`, by: DEMO.them }));
    answer(doc.d).forEach((d, i) => later(3100 + i * 1500, () => {
      here(false);
      store.put('msg', d, { by: DEMO.them });
    }));
  });
  return () => {
    off();
    sky();
    clearInterval(beat);
    spot = { ...DEMO_SPOTS.them };
    live.set({ spot: undefined });
    timers.forEach(clearTimeout);
  };
}

let spot: { lat: number; lng: number; speed?: number } = { ...DEMO_SPOTS.them };
/** On the map, Amore sets off along the real streets, a little faster than real life. */
export function stroll() {
  let on = true;
  let timer: ReturnType<typeof setInterval> | undefined;
  void findWay(spot, DEMO_SPOTS.me, 'foot').then((way) => {
    if (!way || !on) return;
    const pts = way.line.map(([lng, lat]) => ({ lat, lng }));
    let i = 1;
    timer = setInterval(() => {
      let step = 0.016; // km at a time
      while (i < pts.length && step > 0) {
        const d = distanceKm(spot, pts[i]);
        if (d <= step) [spot, step, i] = [{ ...pts[i] }, step - d, i + 1];
        else [spot, step] = [{ lat: spot.lat + ((pts[i].lat - spot.lat) * step) / d, lng: spot.lng + ((pts[i].lng - spot.lng) * step) / d }, 0];
      }
      live.pretend({ on: true, seen: Date.now(), sharing: -1, spot: { ...spot, speed: i < pts.length ? 1.4 : 0, at: Date.now() } });
      if (i >= pts.length) clearInterval(timer);
    }, 1500);
  }).catch(() => {});
  return () => {
    on = false;
    clearInterval(timer);
  };
}
