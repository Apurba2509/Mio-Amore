/**
 * What is it? One draws, the other one sees it grow, stroke by stroke, and guesses. If both sit at
 * the table there is a clock, and letters show up on the way. If one of you is away nobody hurries:
 * the drawing waits. What you say to each other lies below it, the same on both phones: whose face,
 * on their paper, and what became of a guess.
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withDelay, withTiming, ZoomIn } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { kv, type Someone, store, useLive, useSession } from '@/data';
import type { Doc, Drawing } from '@/data/types';
import { DoodlePad, InkLive, InkView } from '@/features/chat/Ink';
import { papers } from '@/features/chat/look';
import { buzz, feel } from '@/feel';
import { Face } from '@/paper/Face';
import { Field, type Give, type Input, Shake, type Take } from '@/paper/forms';
import { Fibre, Ink, Press, rest, Stitched, usePaper } from '@/paper/kit';
import { ask, slip } from '@/paper/Over';
import type { CardName } from '@/paper/theme';
import { useAwake } from '@/scene/clock';

import { Fuse } from '../Fuse';
import type { End } from '../rules';
import { agree, type Clock, close, core, given, heardAs, LATER, offer, remaining, ROUND, SHOWS, SORTS, tells, turn } from '../scribble';
import { overOf, sheetOf } from '../table';
import type { Playing } from '../useGame';

export interface Drawn {
  word?: string;
  ink?: Drawing;
  /** Still being drawn. The other one sees every stroke, and may guess already. */
  open?: 1;
  /** Seconds that were left when this was sent. Without it there is no clock. */
  left?: number;
  guess?: string;
  /** With a right guess: after how many seconds. */
  score?: number;
  /** Only said, not guessed. */
  say?: string;
  give?: 1;
}

/** So often the strokes go over to the other phone while I draw. */
const EVERY = 900;
/** What one can say with a finger that is busy drawing. */
const QUICK = ['cold', 'warm', 'almost!'];

interface Line {
  id: string;
  mine: boolean;
  text: string;
  /** What became of it, if it was a guess. */
  how?: 'right' | 'close' | 'wrong';
}
function linesOf(moves: Doc<'move'>[], uid: string, word?: string): Line[] {
  return moves.flatMap((m): Line[] => {
    const { guess, say } = m.d.v as Drawn;
    if (say) return [{ id: m.id, mine: m.by === uid, text: say }];
    if (!guess) return [];
    const as = word ? heardAs(guess, word) : 'talk';
    return [{ id: m.id, mine: m.by === uid, text: guess, how: as === 'talk' ? undefined : as === 'right' ? 'right' : close(core(guess), word!) ? 'close' : 'wrong' }];
  });
}

export function DrawBoard({ p, onWord }: { p: Playing; /** What I am drawing right now. It stands between the two of us, where I see it all the time. */ onWord: (word?: string) => void }) {
  const { game, moves, uid, them } = p;
  const page = game && sheetOf(game, moves);
  const first = page?.d.v as Drawn | undefined;
  const lines = useMemo(() => linesOf(moves, uid, first?.word), [first?.word, moves, uid]);
  // Whoever has watched it being made does not need to see it made once more.
  const [live, setLive] = useState(!!first?.open);
  if (first?.open && !live) setLive(true);
  if (!game) return null;
  const drawer = game.d.setup.first === uid;
  const over = overOf(game, moves, uid, them.uid);
  if (drawer && !over && (!first || first.open)) return <Easel p={p} first={first} lines={lines} onWord={onWord} />;
  if (!first || !page) return <Choosing id={game.id} name={them.name} />;
  return <Paper p={p} first={first} stamp={page.up} lines={lines} drawer={drawer} live={live && !drawer} over={over} />;
}

/** Is the other one looking at this very table? */
function useThere(id: string) {
  const { demo } = useSession();
  const { theirs, online } = useLive();
  return demo || (online && theirs?.at === id);
}

function Choosing({ id, name }: { id: string; name: string }) {
  const there = useThere(id);
  return (
    <Animated.View entering={FadeIn.duration(240)} style={s.wait}>
      <Ink kind="h2" center>
        {there ? `${name} is choosing a word` : `Now it is up to ${name}`}
      </Ink>
      <Ink soft center>
        {there ? 'You see every stroke as soon as it is drawn.' : `${name} is not here right now. You hear it as soon as the drawing is there.`}
      </Ink>
    </Animated.View>
  );
}

/* ---------------------------------------------------------- what is said */

/** A pencil goes over it: not this one. */
function Crossed({ color }: { color: string }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withDelay(260, withTiming(1, { duration: 200, easing: Easing.out(Easing.quad) })));
  }, [p]);
  const a = useAnimatedStyle(() => ({ transform: [{ rotate: '-1.6deg' }, { scaleX: p.get() }] }));
  return <Animated.View style={[s.crossed, { backgroundColor: color }, a]} />;
}

const LINE = 35;
/** The last few things that were said, the newest at the bottom, like in the chat. Always as high, so nothing jumps while a finger draws or writes. */
const Talk = memo(function Talk({ lines, most, me, them, empty }: { lines: Line[]; most: number; me: Someone; them: Someone; /** As long as nobody has said anything. */ empty?: string }) {
  const t = usePaper();
  const tone: Record<'mine' | 'theirs', CardName> = useMemo(() => papers(me.look.dye, them.look.dye), [me.look.dye, them.look.dye]);
  return (
    <View style={[s.lines, { height: most * LINE }]}>
      {!lines.length && empty ? (
        <Ink kind="small" faint center style={s.nothing}>
          {empty}
        </Ink>
      ) : null}
      {lines.slice(-most).map((l) => {
        const c = t[tone[l.mine ? 'mine' : 'theirs']];
        const word = l.how === 'close' ? 'so close!' : l.how === 'right' ? 'yes!' : undefined;
        return (
          <Animated.View key={l.id} entering={ZoomIn.springify().mass(0.6).damping(13).stiffness(240)} accessible accessibilityLabel={`${l.mine ? 'You' : them.name}: ${l.text}${l.how ? `, ${word ?? 'no'}` : ''}`} style={[s.said, l.mine ? s.mine : s.theirs]}>
            <Face who={l.mine ? me : them} size={28} />
            <View style={[s.strip, { backgroundColor: c.bg }, rest(t, 1)]}>
              <Ink kind="small" color={c.ink} numberOfLines={1} style={l.how === 'wrong' && s.wrong}>
                {l.text}
              </Ink>
              {l.how === 'wrong' ? <Crossed color={c.ink} /> : null}
            </View>
            {word ? (
              <Ink kind="bold" color={l.how === 'right' ? (t.night ? '#A9C08C' : '#4F6B35') : t.night ? '#E9C46A' : '#8A6312'} numberOfLines={1}>
                {word}
              </Ink>
            ) : null}
          </Animated.View>
        );
      })}
    </View>
  );
});

function Say({ value, onChange, onSend, placeholder, n, field }: { value: string; onChange: (s: string) => void; onSend: Take; placeholder: string; /** Add one to shake. */ n: number; field?: React.RefObject<Input | null> }) {
  const t = usePaper();
  const give = useRef<Give>(null);
  return (
    <Shake n={n}>
      {/* The keyboard stays: whoever guessed wrong wants to guess again. */}
      <Field field={field} give={give} kind="h2" value={value} onChangeText={onChange} placeholder={placeholder} maxLength={40} autoCorrect={false} autoCapitalize="none" accessibilityLabel={placeholder} returnKeyType="send" submitBehavior="submit" onEnter={onSend} style={s.write} />
      <Pressable accessibilityRole="button" accessibilityLabel="Say it" hitSlop={8} onPressIn={() => buzz('light')} onPress={() => give.current?.(onSend)} style={({ pressed }) => [s.send, pressed && s.dim]}>
        <Svg width={28} height={26} viewBox="0 0 28 26">
          <Path d="M3 13.6C9 12 16 8 25 2.6C21 9.6 19 16 18.4 23.4C16.6 20 14.4 17.6 11.4 16.2C8.6 15 5.6 14.4 3 13.6ZM11.4 16.2L25 2.6" stroke={value.trim() ? (t.night ? '#F08A98' : t.cherry) : t.faint} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Svg>
      </Pressable>
    </Shake>
  );
}

/* ------------------------------------------------------------- who draws */

const OFFERED = 'page:words';
/** Everything the two of us have drawn, whoever it was, and everything that was offered to me, the oldest first. */
function had(): string[] {
  const tables = new Set(store.list('game').filter((g) => g.d.g === 'draw').map((g) => g.id));
  const drawn = store.list('move').flatMap((m) => (tables.has(m.d.game) ? (m.d.v as Drawn | undefined)?.word ?? [] : []));
  return [...drawn, ...(JSON.parse(kv.get(OFFERED) ?? '[]') as string[])];
}
/** Three words nobody here has had yet. They stay on the table until one of them is drawn. */
function deal(place: string): string[] {
  const three = offer(had());
  kv.set(OFFERED, JSON.stringify([...(JSON.parse(kv.get(OFFERED) ?? '[]') as string[]), ...three].slice(-400)));
  kv.set(place, JSON.stringify({ three }));
  return three;
}

/** Where I draw. What I have done so far is kept on my phone, and if the other one is at the table, they see it grow. */
function Easel({ p, first, lines, onWord }: { p: Playing; first?: Drawn; lines: Line[]; onWord: (word?: string) => void }) {
  const t = usePaper();
  const { width, height } = useWindowDimensions();
  const { game, me, them, sketch, tell, end } = p;
  const id = game!.id;
  const awake = useAwake();
  const there = useThere(id);
  const draft = `page:sheet:${id}`;
  const [{ three: lying, ...begun }] = useState<Drawn & { three?: string[] }>(() => ({ word: first?.word, ink: first?.ink, left: first?.left, ...(JSON.parse(kv.get(draft) ?? 'null') as Drawn | null) }));
  const [word, setWord] = useState(begun.word);
  useEffect(() => {
    onWord(word);
    return () => onWord(undefined);
  }, [onWord, word]);
  // The same three for as long as this table is open, also when I leave it and come back.
  const [three, setThree] = useState<string[]>(() => (begun.word ? [] : lying ?? deal(draft)));
  const sheet = useRef<Drawn>(begun);

  // The clock runs while both of you are here, and only then.
  const [clock, setClock] = useState<Clock>({ left: begun.left ?? ROUND, since: 0 });
  const runs = there && awake && !!word;
  useEffect(() => setClock((c) => turn(c, runs)), [runs]);
  const now = useRef(clock);
  useEffect(() => {
    now.current = clock;
  }, [clock]);

  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const send = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
    sketch({ ...sheet.current, open: 1, left: remaining(now.current) } satisfies Drawn);
  }, [sketch]);
  const show = useCallback(() => {
    timer.current ??= setTimeout(send, EVERY);
  }, [send]);
  // They sit down, or I have chosen: from now on both of us look at the same page and the same clock.
  useEffect(() => {
    if (!runs) return;
    const f = setTimeout(send, 60);
    return () => clearTimeout(f);
  }, [runs, send]);
  // They got it, or I left the table: what was still on the way goes now. And whoever comes back has
  // as many seconds left as when they went.
  useEffect(() => () => {
    if (timer.current) send();
    if (store.get<'game'>(id)?.d.over) kv.remove(draft);
    else if (sheet.current.word && kv.get(draft)) kv.set(draft, JSON.stringify({ ...sheet.current, left: remaining(now.current) }));
  }, [draft, id, send]);
  useEffect(() => {
    if (!clock.since) return;
    const f = setTimeout(() => {
      clearTimeout(timer.current);
      timer.current = undefined;
      kv.remove(draft);
      sketch({ ...sheet.current, left: 0 } satisfies Drawn);
      end({});
    }, remaining(clock) * 1000);
    return () => clearTimeout(f);
  }, [clock, draft, end, sketch]);

  const changed = useCallback((ink: Drawing) => {
    sheet.current = { ...sheet.current, ink };
    kv.set(draft, JSON.stringify({ ...sheet.current, left: remaining(now.current) }));
    if (runs) show();
  }, [draft, runs, show]);

  // What they say can be heard, but the hand need not stop for it.
  const theirs = lines.filter((l) => !l.mine);
  const heard = useRef(theirs.length);
  useEffect(() => {
    if (theirs.length > heard.current) feel.pop();
    heard.current = theirs.length;
  }, [theirs.length]);

  const [writing, setWriting] = useState(false);
  const [text, setText] = useState('');
  const [n, setN] = useState(0);
  const say = (x: string) => {
    if (!x.trim()) return;
    if (tells(x, word!)) {
      feel.oops();
      setN(n + 1);
      return void slip({ keep: 'poke', title: 'That would tell it', body: 'Say what you like, but not the word.' });
    }
    feel.tap();
    setText('');
    // First the keyboard goes, then the line. The other way round it can stay, and writes to nobody.
    Keyboard.dismiss();
    setTimeout(() => setWriting(false), 90);
    return () => tell({ say: x.trim() } satisfies Drawn);
  };

  if (!word) {
    return (
      <View style={s.words}>
        <Ink kind="h2" center>
          Which one can you draw?
        </Ink>
        {three.map((w, i) => (
          <View key={w} style={s.choice}>
            <Press label={`${w}, ${SORTS[i]}`} tilt={(i - 1) * 1.4} onPress={() => { feel.paper(); sheet.current = { word: w }; kv.set(draft, JSON.stringify({ word: w })); setWord(w); }} style={[s.word, { backgroundColor: [t.butter, t.blush, t.sage][i].bg }, rest(t, 1)]}>
              <View style={s.under}>
                <Fibre card strength={0.8} />
              </View>
              <Ink kind="h2" color={[t.butter, t.blush, t.sage][i].ink}>
                {w}
              </Ink>
            </Press>
            <Ink kind="tiny" faint>
              {SORTS[i]}
            </Ink>
          </View>
        ))}
        <Stitched title="Three others" color={t.faint} onPress={() => { feel.paper(); setThree(deal(draft)); }} style={s.mid} />
        <Ink kind="small" faint center>
          {there ? `The clock begins as soon as you choose. You have ${ROUND} seconds.` : `${them.name} is not here right now. Take your time, the drawing waits.`}
        </Ink>
      </View>
    );
  }
  const wide = Math.min(width - 44, 460);
  return (
    <View style={s.easel}>
      {there ? <Fuse clock={clock} width={wide} /> : <Ink kind="small" faint style={s.calm}>{them.name} is not here. No clock, take your time.</Ink>}
      <DoodlePad
        plain
        to={them.name}
        start={begun.ink}
        onChange={changed}
        // They see every stroke as it is. There is nothing to send.
        middle={there ? <View /> : undefined}
        onDone={(ink) => {
          clearTimeout(timer.current);
          timer.current = undefined;
          kv.remove(draft);
          feel.send();
          sketch({ word, ink } satisfies Drawn);
        }}
      />
      {there || lines.length ? <Talk lines={lines} most={height < 780 ? 1 : height < 900 ? 2 : 3} me={me} them={them} empty={`${them.name} sees every stroke, and may guess already.`} /> : <Ink kind="small" faint center>{them.name} can guess as soon as you have sent it.</Ink>}
      {!there ? null : writing ? <Writing value={text} onChange={setText} onSend={say} n={n} /> : (
        <View style={s.quick}>
          <Ink kind="small" soft numberOfLines={1} style={s.tell}>
            Tell {them.name}:
          </Ink>
          {QUICK.map((q, i) => (
            <Press key={q} label={`Tell ${them.name}: ${q}`} tilt={i - 1} onPress={() => say(q)?.()} style={[s.bit, { backgroundColor: t.cream.bg }, rest(t, 1)]}>
              <Ink kind="small" color={t.cream.ink}>
                {q}
              </Ink>
            </Press>
          ))}
          <Press label={`Write something to ${them.name}`} onPress={() => setWriting(true)} style={[s.bit, { backgroundColor: t.cream.bg }, rest(t, 1)]}>
            <Svg width={20} height={19} viewBox="0 0 20 19">
              <Path d="M3.4 15.8L4.4 11.6L13.6 2.4C14.4 1.6 15.6 1.7 16.4 2.5C17.2 3.3 17.3 4.5 16.5 5.3L7.4 14.6ZM11.8 4.4L14.6 7.2" stroke={t.cream.ink} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </Svg>
          </Press>
        </View>
      )}
    </View>
  );
}

function Writing(o: { value: string; onChange: (s: string) => void; onSend: Take; n: number }) {
  const field = useRef<Input>(null);
  useEffect(() => {
    const f = setTimeout(() => field.current?.focus(), 80);
    return () => clearTimeout(f);
  }, []);
  return <Say {...o} field={field} placeholder="a hint, not the word" />;
}

/* ------------------------------------------------------------ who guesses */

/** One seam for every letter. What is given away is sewn on it. */
function Slots({ word, known }: { word: string; known: Set<number> }) {
  const t = usePaper();
  const w = word.length > 9 ? 21 : 26;
  return (
    <View style={s.slots} accessible accessibilityLabel={`${word.length} letters${known.size ? `: ${Array.from(word, (c, i) => (known.has(i) ? c : 'blank')).join(', ')}` : ''}`}>
      {Array.from(word, (c, i) => (
        <View key={i} style={{ width: w, alignItems: 'center' }}>
          <View style={s.letter}>
            {known.has(i) ? (
              <Animated.View entering={ZoomIn.springify().mass(0.6).damping(11).stiffness(230)}>
                <Ink kind="h2" color={t.night ? '#F08A98' : t.cherry} maxFontSizeMultiplier={1}>
                  {c}
                </Ink>
              </Animated.View>
            ) : null}
          </View>
          <View style={[s.seam, { width: w - 7, backgroundColor: t.soft }]} />
        </View>
      ))}
    </View>
  );
}

/** The drawing on the table, and below it what it might be. */
function Paper({ p, first, stamp, lines, drawer, live, over }: { p: Playing; first: Drawn; /** When it was last sent. */ stamp: number; lines: Line[]; drawer: boolean; live: boolean; over?: End }) {
  const t = usePaper();
  const { width, height } = useWindowDimensions();
  const { game, uid, me, them, moves, tell, end } = p;
  const id = game!.id;
  const awake = useAwake();
  const there = useThere(id);
  const low = height < 780;
  // At the end there are a few words and a button more, and all of it should be seen at once.
  const w = Math.min(width - 44, 380, (height * (over ? 0.33 : low ? 0.36 : 0.42) * 1000) / 1060);
  const [text, setText] = useState('');
  const [n, setN] = useState(0);

  // Their clock, as they told it. It stands still when one of us is away, on both phones.
  const timed = !!first.open && first.left !== undefined && !over;
  const runs = timed && there && awake;
  const on = useRef(runs);
  on.current = runs;
  const { left } = first;
  const [clock, setClock] = useState<Clock | undefined>(() => (timed ? { left: left!, since: 0 } : undefined));
  useEffect(() => setClock((c) => (timed && left !== undefined ? agree(c, left, on.current) : c)), [left, stamp, timed]);
  useEffect(() => setClock((c) => c && turn(c, runs)), [runs]);
  useEffect(() => {
    if (!clock?.since || drawer) return;
    // The one who draws says when time is up. Only if nothing is heard from them, it ends here.
    const f = setTimeout(() => end({}), remaining(clock) * 1000 + 2600);
    return () => clearTimeout(f);
  }, [clock, drawer, end]);

  // Letters show up by the clock, or by how long I have been looking.
  const place = `page:letters:${id}`;
  const [shown, setShown] = useState(() => Number(kv.get(place) ?? 0));
  useEffect(() => {
    if (over || drawer || (timed && !clock?.since)) return;
    const waits = timed && clock ? SHOWS.map((x) => remaining(clock) - x) : LATER;
    const timers = waits.map((x, i) => setTimeout(() => setShown((k) => {
      if (i < k) return k;
      feel.pop();
      kv.set(place, String(i + 1));
      return i + 1;
    }), Math.max(0, x) * 1000));
    return () => timers.forEach(clearTimeout);
  }, [clock, drawer, over, place, timed]);
  const word = first.word ?? '';
  const known = useMemo(() => (over ? new Set(Array.from(word, (_, i) => i)) : given(word, game!.d.setup.seed, shown)), [game, over, shown, word]);

  // What the other one says is heard as well.
  const theirs = lines.filter((l) => !l.mine).length;
  const heard = useRef(theirs);
  useEffect(() => {
    if (theirs > heard.current) feel.pop();
    heard.current = theirs;
  }, [theirs]);

  const go: Take = (said) => {
    const x = said.trim();
    if (!x) return;
    if (drawer && !over && tells(x, word)) {
      feel.oops();
      setN(n + 1);
      return void slip({ keep: 'poke', title: 'That would tell it', body: 'Say what you like, but not the word.' });
    }
    setText('');
    const as = over || drawer ? 'talk' : heardAs(x, word);
    if (as === 'talk') return () => {
      feel.tap();
      tell({ say: x } satisfies Drawn);
    };
    const right = as === 'right';
    // The guess itself says that it was right, and when. So even if the other phone calls time in the same moment, it counts.
    const score = right && clock ? { score: Math.max(1, Math.round(ROUND - remaining(clock))) } : {};
    return () => {
      tell({ guess: x, ...score } satisfies Drawn);
      if (right) {
        Keyboard.dismiss();
        end({ won: uid, ...score });
        // Not right is nothing bad. A pencil goes over it, and one guesses on.
      } else feel.tap();
    };
  };
  // It lies close to the line one writes on, and a thumb is wide.
  const giveUp = async () => {
    Keyboard.dismiss();
    if (!(await ask({ title: 'Shall I tell you?', body: 'Then this one is over.', yes: 'Tell me', no: 'Let me look again' }))) return;
    feel.paper();
    tell({ give: 1 } satisfies Drawn);
    end({});
  };
  const gave = moves.some((m) => (m.d.v as Drawn).give);
  const seconds = over?.score;
  return (
    <Animated.View entering={FadeIn.duration(240)} style={s.all}>
      {timed && clock ? <Fuse clock={clock} width={w} /> : null}
      <View style={[s.sheet, { width: w, minHeight: w * 1.06, backgroundColor: t.cream.bg }, rest(t, 2)]}>
        <View style={s.under}>
          <Fibre card strength={0.8} />
        </View>
        {!first.ink ? null : live ? <InkLive ink={first.ink} width={w} /> : <InkView ink={first.ink} width={w} auto={!over} />}
      </View>
      {over ? (
        <Animated.View entering={FadeIn.duration(260)} style={s.end}>
          <Ink kind="h1" center>
            {over.won ? `“${word}”, of course` : `It was “${word}”`}
          </Ink>
          <Ink soft center>
            {over.won ? (seconds ? `${over.won === uid ? 'You' : them.name} had it after ${seconds} ${seconds === 1 ? 'second' : 'seconds'}.` : `${over.won === uid ? 'You' : them.name} found it.`) : gave ? 'Not every whale looks like one.' : 'The time ran out. It was a good one.'}
          </Ink>
        </Animated.View>
      ) : drawer ? null : <Slots word={word} known={known} />}
      <View style={[s.talk, { width: Math.min(width - 44, 420) }]}>
        <Talk lines={lines} most={low || over ? 2 : 3} me={me} them={them} empty={over || drawer ? undefined : 'Guess as often as you like. You can also just talk.'} />
        <Say value={text} onChange={setText} onSend={go} n={n} placeholder={over ? 'say something' : drawer ? `a hint for ${them.name}?` : 'type your guess'} />
      </View>
      {over || drawer || first.open ? null : <Stitched title="Tell me" color={t.faint} onPress={() => void giveUp()} style={s.give} />}
    </Animated.View>
  );
}

const s = StyleSheet.create({
  wait: { paddingVertical: 60, paddingHorizontal: 30, gap: 10 },
  words: { gap: 16, paddingVertical: 14 },
  choice: { alignItems: 'center', gap: 6 },
  word: { paddingHorizontal: 34, paddingVertical: 13, borderRadius: 3 },
  mid: { alignSelf: 'center' },
  give: { alignSelf: 'center', marginTop: 14 },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  easel: { gap: 6 },
  // The clock and this line are as high as each other.
  calm: { height: 26, paddingTop: 3 },
  // As high as the line to write on, which takes its place.
  quick: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 50 },
  tell: { flexShrink: 1 },
  bit: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 2 },
  lines: { justifyContent: 'flex-end', gap: 5, marginBottom: 6, overflow: 'visible' },
  nothing: { paddingBottom: 6 },
  said: { flexDirection: 'row', alignItems: 'center', gap: 6, height: LINE - 5, maxWidth: '100%' },
  mine: { alignSelf: 'flex-end', flexDirection: 'row-reverse', transformOrigin: 'right' },
  theirs: { alignSelf: 'flex-start', transformOrigin: 'left' },
  strip: { flexShrink: 1, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 2 },
  wrong: { opacity: 0.75 },
  crossed: { position: 'absolute', left: 7, right: 7, top: '58%', height: 1.7, borderRadius: 1, transformOrigin: 'left' },
  write: { paddingRight: 48 },
  send: { position: 'absolute', right: 2, bottom: 10, width: 40, height: 36, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.6 },
  slots: { flexDirection: 'row', justifyContent: 'center', height: 40 },
  letter: { height: 32, justifyContent: 'flex-end' },
  seam: { height: 2.4, borderRadius: 2, marginTop: 3 },
  all: { gap: 10, alignItems: 'center' },
  sheet: { alignSelf: 'center', borderRadius: 3, overflow: 'hidden' },
  end: { gap: 4, paddingTop: 4 },
  talk: { gap: 10 },
});
