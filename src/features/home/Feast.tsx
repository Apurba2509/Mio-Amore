/** A day to celebrate in the harbour: rockets for the two of you, seen on both phones, and the turn of the year. */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useSharedValue, ZoomIn } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { kv, live, type Someone, useList, useSession } from '@/data';
import type { LiveState } from '@/data/live';
import { DYE_NAMES } from '@/data/look';
import type { Day, Doc } from '@/data/types';
import { Envelope } from '@/features/memories/Envelope';
import { openLetter, WriteSheet } from '@/features/memories/Letters';
import { buzz, feel, play } from '@/feel';
import { dayOf } from '@/lib/dates';
import { triedRockets } from '@/features/news/state';
import { type Feast, feastOn, leftClock, leftText, show, type Shot, turnOf } from '@/lib/feasts';
import { useStayOn } from '@/lib/stay';
import { FROM, UNTIL, yearsToTell } from '@/lib/year';
import { Ink, Label, Stitched } from '@/paper/kit';
import { isOpen, sheet, slip } from '@/paper/Over';
import { useAwake } from '@/scene/clock';
import { GOLD, lasts, RISE, type Rocket } from '@/scene/Fireworks';
import { css, type Light } from '@/scene/light';

import { skyGlow } from './Sky';

/** While building: `/?eve=20` makes it twenty seconds to midnight. */
let shift = 0;
export const pretendEve = (seconds: number) => {
  if (Number.isFinite(seconds)) shift = turnOf(Date.now()).at - seconds * 1000 - Date.now();
};
const clock = () => Date.now() + shift;

const HOUR = 3_600_000;
export type Turn = { phase: 'far' | 'today' | 'hour' | 'new'; at: number; year: number };
const turnNow = (): Turn => {
  const now = clock();
  const { at, year } = turnOf(now);
  const left = at - now;
  return { at, year, phase: left > 7 * HOUR ? 'far' : left > HOUR ? 'today' : left > 0 ? 'hour' : left > -HOUR / 2 ? 'new' : 'far' };
};
/** How far it is to the new year, and what is celebrated today. Looked at again whenever it may have changed. */
export function useFeast(o: { since?: Day; mine?: Day; theirs?: Day; them: string; here: boolean; /** The day the stamps were complete. */ card?: Day }): { feast?: Feast; turn: Turn } {
  const { since, mine, theirs, them, here, card } = o;
  const [turn, setTurn] = useState(turnNow);
  const [day, setDay] = useState(() => feastKey(clock()));
  useEffect(() => {
    let f: ReturnType<typeof setTimeout>;
    const look = () => {
      const t = turnNow();
      setTurn((was) => (was.phase === t.phase && was.year === t.year ? was : t));
      setDay(feastKey(clock()));
      // At the turn itself to the millisecond, otherwise twice a minute.
      f = setTimeout(look, Math.max(20, Math.min(30_000, t.at - clock() > 0 ? t.at - clock() + 5 : 30_000)));
    };
    look();
    return () => clearTimeout(f);
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const feast = useMemo(() => (here ? feastOn(clock(), { since, mine, theirs, them, card }) : undefined), [card, day, here, mine, since, theirs, them]);
  return { feast, turn };
}
const feastKey = (now: number) => `${dayOf(now)} ${new Date(now).getHours() >= 17}`;

/* --------------------------------------------------------------- rockets */

const MANY = 13;
const SHOWN = 'page:feast';
/** What goes up over the harbour. Everything I send up goes up on the other phone as well. */
export function useFireworks({ feast, turn, front, waterY, width, mine, theirs, fire }: { feast?: Feast; turn: Turn; /** The harbour is open, and in front. */ front: boolean; waterY: number; width: number; mine: Someone; theirs: Someone; fire: LiveState['fire'] }) {
  const { demo } = useSession();
  const on = !!feast;
  /** On a day without a reason, only to see what it is like. */
  const [trying, setTrying] = useState(false);
  const rockets = useSharedValue<Rocket[]>([]);
  const up = useRef<Rocket[]>([]);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const later = useCallback((ms: number, f: () => void) => {
    const t = setTimeout(() => {
      timers.current.delete(t);
      f();
    }, ms);
    timers.current.add(t);
  }, []);
  useEffect(() => {
    const all = timers.current;
    return () => all.forEach(clearTimeout);
  }, []);

  const [a, b] = [DYE_NAMES.indexOf(mine.look.dye), DYE_NAMES.indexOf(theirs.look.dye)];
  // Two people in the same colour still want to see whose is whose.
  const colour = useCallback((whose: 0 | 1 | 2) => (whose === 2 ? GOLD : whose === 0 ? a : a === b ? (a === 0 ? 4 : 0) : b), [a, b]);
  const shoot = useCallback((r: Pick<Rocket, 'x' | 'y' | 'shape' | 'c' | 'big'>, loud = 0.5) => {
    const now = Date.now();
    const one = { ...r, t0: now, seed: Math.floor(Math.random() * 1000) };
    const lift = (all: Rocket[]) => {
      up.current = all;
      rockets.set(all);
    };
    lift([...up.current.filter((x) => Date.now() < x.t0 + lasts(x)), one].slice(-MANY));
    play('rocket', loud * 0.42);
    later(RISE * 1000, () => {
      buzz(loud > 0.4 ? 'medium' : 'tick');
      play('boom', loud);
    });
    // When the last one is out, nothing is drawn any more.
    later(lasts(one) + 60, () => lift(up.current.filter((x) => Date.now() < x.t0 + lasts(x))));
  }, [later, rockets]);

  /* ----------------------------------------------------- the two of us */
  const told = useRef<{ n: number; list: [number, number, number][]; busy?: boolean }>({ n: 0, list: [] });
  const sky = useCallback((px: number, py: number) => {
    triedRockets();
    const [x, y] = [px / width, Math.max(0.12, Math.min(0.7, py / waterY))];
    const s = Math.random();
    const shape = s < 0.4 ? 0 : s < 0.68 ? 1 : s < 0.84 ? 2 : 3;
    shoot({ x, y, shape, c: colour(0), big: 0.85 + Math.random() * 0.35 });
    const t = told.current;
    t.n++;
    t.list = [...t.list, [Math.round(x * 1000), Math.round(y * 1000), shape] as [number, number, number]].slice(-5);
    if (t.busy) return;
    t.busy = true;
    // Whoever taps wildly sends a handful at a time.
    later(200, () => {
      t.busy = false;
      live.set({ fire: [t.n, t.list] }, true);
    });
  }, [colour, later, shoot, waterY, width]);
  useEffect(() => {
    if (!on || !front) return;
    return () => {
      told.current = { n: 0, list: [] };
      if (live.mine.fire) live.set({ fire: undefined });
    };
  }, [front, on]);
  const seen = useRef<number>(undefined);
  useEffect(() => {
    const [n, list] = fire ?? [0, []];
    const before = seen.current;
    seen.current = n;
    // What was in the air before I came is over.
    if (!on || !front || before === undefined || !n || n === before) return;
    list.slice(-Math.min(list.length, n > before ? n - before : n)).forEach(([x, y, shape], i) => later(i * 190, () => shoot({ x: x / 1000, y: y / 1000, shape: shape % 4, c: colour(1), big: 1 }, 0.4)));
  }, [colour, fire, front, later, on, shoot]);

  /* --------------------------------------------------------- the show */
  const at = turn.phase === 'new' ? turn.at : undefined;
  const kind = feast?.kind;
  useEffect(() => {
    if (!on || !front) return;
    let list: Shot[];
    let from: number;
    if (at) [list, from] = [show(), at];
    else {
      // On any other day a few to say hello, once each time the app is opened.
      if (hello.given === dayOf()) return;
      [list, from] = [show(Math.random, true), clock() + 900];
    }
    let f: ReturnType<typeof setTimeout>;
    let i = 0;
    const next = () => {
      const t = clock() - from;
      // Whoever comes later sees what is left of it.
      while (i < list.length && list[i].at < t - 500) i++;
      const s = list[i];
      if (!s) return;
      f = setTimeout(() => {
        hello.given = dayOf();
        shoot({ x: s.x, y: s.y, shape: s.shape, c: colour(s.whose), big: s.big }, at ? 0.2 + Math.random() * 0.25 : 0.3);
        i++;
        next();
      }, Math.max(0, s.at - t));
    };
    next();
    return () => clearTimeout(f);
  }, [at, colour, front, on, shoot]);

  // Nobody would try it by themselves.
  useEffect(() => {
    if (!feast || !front || at) return;
    const key = `${kind} ${dayOf()}`;
    if (kv.get(SHOWN) === key) return;
    const f = setTimeout(() => {
      if (isOpen()) return;
      kv.set(SHOWN, key);
      slip({ keep: 'heart', title: feast.title, body: feast.body, ms: 7000 });
    }, demo ? 5000 : 4200);
    return () => clearTimeout(f);
  }, [at, demo, feast, front, kind]);
  /** Three of them, and they stay on this phone. */
  const tryIt = useCallback(() => {
    triedRockets();
    setTrying(true);
    [[0.27, 0.36, 1, 1.05], [0.74, 0.3, 0, 1], [0.5, 0.46, 1, 1.4]].forEach(([x, y, shape, big], i) => later(450 + i * 560, () => shoot({ x, y, shape, c: colour(i as 0 | 1 | 2), big }, 0.4)));
    later(6400, () => setTrying(false));
  }, [colour, later, shoot]);
  return { rockets: on || trying ? rockets : undefined, sky: on ? sky : undefined, tryIt };
}
const hello = { given: '' };

/* ------------------------------------------------- the turn of the year */

function useLeft(at: number) {
  const [left, setLeft] = useState(() => at - clock());
  useEffect(() => {
    let f: ReturnType<typeof setTimeout>;
    const tick = () => {
      const ms = at - clock();
      setLeft(ms);
      // Just after the second has changed, so no number stands too long or too short.
      if (ms > 0) f = setTimeout(tick, (ms % 1000) + 8);
    };
    tick();
    return () => clearTimeout(f);
  }, [at]);
  return left;
}

/** Under the days you have had together, on the last evening of the year. */
export function LastEvening({ turn, light }: { turn: Turn; light: Light }) {
  const c = css(light.ink);
  const [left, setLeft] = useState(() => turn.at - clock());
  useEffect(() => {
    const f = setInterval(() => setLeft(turn.at - clock()), 10_000);
    return () => clearInterval(f);
  }, [turn.at]);
  return (
    <View style={s.evening} accessible accessibilityLabel={`${turn.year} begins in ${leftText(left)}`}>
      <Star color={c} />
      <Ink kind="bold" color={c} style={skyGlow(light)}>
        {turn.year} in {leftText(left)}
      </Ink>
      <Star color={c} />
    </View>
  );
}
const Star = ({ color }: { color: string }) => (
  <Svg width={14} height={14} viewBox="-11 -11 22 22">
    <Path d="M0 -10C1.2 -3 3 -1.2 10 0C3 1.2 1.2 3 0 10C-1.2 3 -3 1.2 -10 0C-3 -1.2 -1.2 -3 0 -10Z" fill={color} />
  </Svg>
);

/** The last hour, the last ten seconds, and what comes then. It stands where the days stand otherwise. */
export const Midnight = memo(function Midnight({ turn, light, room, them }: { turn: Turn; light: Light; room: number; them: string }) {
  const left = useLeft(turn.at);
  const secs = Math.ceil(left / 1000);
  const last = left > 0 && secs <= 10;
  const over = left <= 0;
  const c = css(light.ink);
  const sh = skyGlow(light);
  const k = Math.min(1, room / 158);
  const size = (over ? 92 : last ? 132 : 84) * k;
  useEffect(() => {
    if (!last) return;
    buzz('heartbeat');
    play('heartbeat', 0.7);
  }, [last, secs]);
  const was = useRef(over);
  useEffect(() => {
    if (over && !was.current) feel.fanfare();
    was.current = over;
  }, [over]);
  // The last ten minutes, and as long as the great show takes. After that the phone may sleep again.
  const awake = useAwake();
  const [shows, setShows] = useState(true);
  useEffect(() => {
    if (!over) return;
    const f = setTimeout(() => setShows(false), 3 * 60_000);
    return () => clearTimeout(f);
  }, [over]);
  useStayOn(awake && shows && left < 10 * 60_000);
  const text = over ? String(turn.year) : last ? String(secs) : leftClock(left);
  return (
    <View style={[s.midnight, { minHeight: 124 * k }]} accessible accessibilityLabel={over ? `Happy New Year ${turn.year}` : `${text} until ${turn.year}`}>
      <Animated.View key={over ? 'over' : last ? secs : 'clock'} entering={over || last ? ZoomIn.springify().mass(0.7).damping(11).stiffness(210) : FadeIn} exiting={last || over ? undefined : FadeOut.duration(120)}>
        <Ink kind="huge" color={c} style={[sh, { fontSize: size, lineHeight: size * 1.06 }]} maxFontSizeMultiplier={1}>
          {text}
        </Ink>
      </Animated.View>
      <Ink kind="h2" color={c} style={[sh, s.unit]} numberOfLines={1}>
        {over ? `Happy New Year, ${them}` : last ? ' ' : `until ${turn.year}`}
      </Ink>
    </View>
  );
});

/** Below the harbour in the first half hour. Once it has flown, the button has done its work. */
export function FirstKiss({ year, onSend }: { year: number; onSend: () => void }) {
  const key = `page:kissed:${year}`;
  const [done, setDone] = useState(() => !!kv.get(key));
  if (done) return null;
  return (
    <Animated.View exiting={FadeOut.duration(200)}>
      <Label title={`The first kiss of ${year}`} style={s.kiss} onPress={() => { kv.set(key, '1'); onSend(); setDone(true); }} />
    </Animated.View>
  );
}

/* --------------------------------------------------- a letter for midnight */

/** The last two days of the year, and the first one, when it has opened. */
export function useMidnightLetter(turn: Turn) {
  const { uid } = useSession();
  const waiting = useList('gift');
  const letters = useList('letter');
  const opened = useList('opened');
  const day: Day = `${turn.year}-01-01`;
  const near = turn.at - clock();
  const stage = near > 40 * HOUR || near < -24 * HOUR ? undefined : near > 0 ? 'before' : 'after';
  return useMemo(() => {
    if (!stage) return undefined;
    const sealed = (g: Doc<'gift'>) => g.d.letter && Math.abs(g.d.opens - turn.at) < 14 * HOUR;
    const mine = waiting.find((g) => sealed(g) && g.by === uid);
    const theirs = waiting.find((g) => sealed(g) && g.by !== uid);
    const came = letters.find((l) => l.by !== uid && l.d.when.t === 'day' && l.d.when.day === day);
    const read = !!came && opened.some((o) => o.d.letter === came.id);
    if (stage === 'after' && (!came || read)) return undefined;
    return { day, over: stage === 'after', mine: !!mine, theirs: !!theirs, came: came?.id };
  }, [day, letters, opened, stage, turn.at, uid, waiting]);
}
export const ForMidnight = memo(function ForMidnight({ them, year, letter }: { them: string; year: number; letter: NonNullable<ReturnType<typeof useMidnightLetter>> }) {
  const { over, mine, theirs, came, day } = letter;
  const write = () => sheet.open(<WriteSheet midnight={{ day, year }} />);
  return (
    <View style={s.letter}>
      <Envelope width={112} paper={over || (theirs && mine) ? 2 : 3} seal={0} />
      <View style={s.words}>
        <Ink kind="h2">{over ? `For you, for ${year}` : mine ? 'Sealed until midnight' : 'A letter for midnight'}</Ink>
        <Ink soft>{over ? `${them} wrote it last year.` : mine ? (theirs ? `Yours, and one from ${them}. No peeking.` : `${them} can read yours at midnight. Not a second earlier.`) : theirs ? `${them} has sealed one for you. It opens at midnight. And yours?` : `Tell ${them} what you wish for ${year}. It opens at midnight, on the second.`}</Ink>
        {over ? <Label small title="Open it" onPress={() => came && openLetter(came)} style={s.button} /> : mine ? null : theirs ? <Label small title="Write mine" onPress={write} style={s.button} /> : <Stitched title="Write it" onPress={write} style={s.button} />}
      </View>
    </View>
  );
});

/* ------------------------------------------------ the little book of a year */

/** Which year is told on Home right now, if any. */
export function yearNow(since: string, today: string): number | undefined {
  const [year] = yearsToTell(since, today);
  const md = today.slice(5);
  return year && (md >= FROM || md <= UNTIL) ? year : undefined;
}

const s = StyleSheet.create({
  evening: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: 8, paddingVertical: 4 },
  midnight: { alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' },
  unit: { marginTop: -2 },
  kiss: { alignSelf: 'center' },
  letter: { flexDirection: 'row', alignItems: 'center', gap: 18, paddingHorizontal: 22 },
  words: { flex: 1, gap: 4 },
  button: { marginTop: 6 },
});
