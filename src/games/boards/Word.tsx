/**
 * A word for you. Each hides one for the other: an ordinary one, or one only the two of them know.
 * Six tries, on paper tiles that turn over one after the other.
 */
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';

import { HIDE } from '@/content/games';
import { buzz, feel, play as sound } from '@/feel';
import { Field, Shake } from '@/paper/forms';
import { Fibre, Ink, Label, Press, rest, usePaper } from '@/paper/kit';
import { GLIDE, SPRING } from '@/theme';

import { GUESSES, type Hidden, lettersOf, LONGEST, type Mark, marksOf, needed, SHORTEST, shuffled } from '../rules';
import { keptBy } from '../table';
import type { Playing } from '../useGame';

/** How long one tile waits for the one before it. */
const TURN = 170;
/** After this long the last tile has turned as well. */
export const settles = (letters: number) => letters * TURN + 420;
const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

function useMarks() {
  const t = usePaper();
  return useMemo(() => ({
    here: { bg: t.night ? '#6E8A4F' : '#A9C188', ink: t.night ? '#FBFBEA' : '#24331A', edge: t.night ? '#C5DBA6' : '#5F7A4B' },
    there: { bg: t.butter.bg, ink: t.butter.ink, edge: t.night ? '#E8C16A' : '#B98A2E' },
    no: { bg: t.night ? '#3A2C2B' : '#E7DACA', ink: t.night ? '#9C8678' : '#8D7767', edge: 'transparent' },
  }), [t]);
}

/** One letter. When the word is sent it turns over, and its other side says how good it was. */
const Tile = memo(function Tile({ letter, mark, i, size, fresh, now }: { letter: string; mark?: Mark; i: number; size: number; /** Turns over in front of my eyes. Otherwise it lies there already turned. */ fresh: boolean; /** The one that is being written. */ now?: boolean }) {
  const t = usePaper();
  const c = useMarks();
  const p = useSharedValue(mark && !fresh ? 1 : 0);
  const put = useSharedValue(1);
  useEffect(() => {
    if (!mark || !fresh) return;
    p.set(withDelay(i * TURN, withTiming(1, { duration: 340 })));
    const f = setTimeout(() => {
      buzz(mark === 'here' ? 'medium' : 'tick');
      if (mark === 'here') sound('pop', 0.28);
    }, i * TURN + 180);
    return () => clearTimeout(f);
  }, [fresh, i, mark, p]);
  useEffect(() => {
    if (letter && now) put.set(withSequence(withTiming(1.13, { duration: 55 }), withSpring(1, SPRING.squish)));
  }, [letter, now, put]);
  const front = useAnimatedStyle(() => ({ opacity: p.get() > 0.5 ? 0 : 1, transform: [{ perspective: 500 }, { rotateX: `${-p.get() * 180}deg` }, { scale: put.get() }] }));
  const back = useAnimatedStyle(() => ({ opacity: p.get() > 0.5 ? 1 : 0, transform: [{ perspective: 500 }, { rotateX: `${180 - p.get() * 180}deg` }] }));
  const k = mark && c[mark];
  return (
    <View style={{ width: size, height: size * 1.1 }}>
      <Animated.View style={[s.side, { backgroundColor: t.cream.bg }, letter ? rest(t, 1) : { opacity: 0.55 }, front]}>
        <Svg style={s.fill as never} viewBox="0 0 50 55" preserveAspectRatio="none">
          <Rect x={3} y={3} width={44} height={49} rx={3} stroke={letter ? t.cream.line : '#B9A58F'} strokeWidth={1.5} strokeDasharray="4 3" strokeLinecap="round" fill="none" />
        </Svg>
        <Ink kind="h1" color={t.cream.ink} style={{ fontSize: size * 0.56, lineHeight: size * 0.8 }} maxFontSizeMultiplier={1}>
          {letter}
        </Ink>
      </Animated.View>
      {k ? (
        <Animated.View style={[s.side, { backgroundColor: k.bg }, rest(t, 1), back]}>
          {/* A seam all round if it is right, only corners if it belongs elsewhere: also without colours one can tell. */}
          <Svg style={s.fill as never} viewBox="0 0 50 55" preserveAspectRatio="none">
            {mark === 'here' ? <Rect x={3.4} y={3.4} width={43.2} height={48.2} rx={3} stroke={k.edge} strokeWidth={2.2} strokeDasharray="5 3.4" strokeLinecap="round" fill="none" /> : mark === 'there' ? <Path d="M4 14V4H14M36 4H46V14M46 41V51H36M14 51H4V41" stroke={k.edge} strokeWidth={2.4} strokeLinecap="round" fill="none" /> : null}
          </Svg>
          <Ink kind="h1" color={k.ink} style={{ fontSize: size * 0.56, lineHeight: size * 0.8 }} maxFontSizeMultiplier={1}>
            {letter}
          </Ink>
        </Animated.View>
      ) : null}
    </View>
  );
});

function Keys({ width, best, onKey }: { width: number; best: Map<string, Mark>; onKey: (k: string) => void }) {
  const t = usePaper();
  const c = useMarks();
  const gap = 5;
  const w = (width - gap * 9) / 10;
  const key = (k: string, wide = 1, child?: React.ReactNode) => {
    const m = best.get(k);
    const look = m ? c[m] : { bg: t.cream.bg, ink: t.cream.ink };
    return (
      <Pressable
        key={k}
        accessibilityRole="button"
        accessibilityLabel={k === '<' ? 'Rub out' : k === '>' ? 'Try it' : k}
        hitSlop={{ top: 4, bottom: 4, left: 2, right: 2 }}
        onPressIn={() => {
          buzz('light');
          onKey(k);
        }}
        style={({ pressed }) => [s.key, { width: w * wide + gap * (wide - 1), backgroundColor: look.bg, transform: [{ translateY: pressed ? 2 : 0 }] }, pressed ? undefined : rest(t, 1)]}>
        {child ?? (
          <Ink kind="h3" color={look.ink} maxFontSizeMultiplier={1}>
            {k}
          </Ink>
        )}
      </Pressable>
    );
  };
  return (
    <View style={[s.keys, { gap: 9 }]}>
      {ROWS.map((row, i) => (
        <View key={row} style={[s.row, { gap }]}>
          {i === 2 ? key('<', 1.5, <Svg width={24} height={18}><Path d="M8 2.4H21Q22.6 2.4 22.6 4V14Q22.6 15.6 21 15.6H8L1.6 9ZM11.4 6L17 12M17 6L11.4 12" stroke={t.cream.ink} strokeWidth={1.9} strokeLinejoin="round" strokeLinecap="round" fill="none" /></Svg>) : null}
          {[...row].map((k) => key(k))}
          {i === 2 ? key('>', 1.5, <Svg width={24} height={18}><Path d="M2.4 9.6C5 11.2 7 13 8.8 15.8C12 10 16 5.8 21.6 2.4" stroke={t.night ? '#F08A98' : t.cherry} strokeWidth={3} strokeLinecap="round" fill="none" /></Svg>) : null}
        </View>
      ))}
    </View>
  );
}

/**
 * How the other one is doing with the word I hid. First of all in words: which word it is about, and
 * how far they are. Next to it a small copy of their board, one line for each try.
 */
function Theirs({ tries, word, name }: { tries: string[]; word: string; name: string }) {
  const t = usePaper();
  const at = needed(tries, word);
  const says = at === undefined ? (tries.length ? `is on try ${tries.length + 1} of ${GUESSES}` : 'has not tried yet') : at <= GUESSES ? `found it in ${at}` : 'did not find it';
  const cell = Math.min(10, 74 / word.length);
  return (
    <View style={[s.theirs, { backgroundColor: t.cream.bg }, rest(t, 1)]} accessible accessibilityLabel={`Your word for ${name} is ${word.toLowerCase()}. ${name} ${says}.`}>
      <View style={s.under}>
        <Fibre card strength={0.8} />
      </View>
      <View style={s.mini}>
        {Array.from({ length: GUESSES }, (_, row) => {
          const m = tries[row] ? marksOf(tries[row], word) : undefined;
          return (
            <View key={row} style={s.miniRow}>
              {Array.from(word, (_x, i) => <View key={i} style={{ width: cell, height: 7, borderRadius: 1.4, backgroundColor: m ? (m[i] === 'no' ? MINI.no : MINI[m[i]]) : 'transparent', borderWidth: m ? 0 : 1, borderColor: t.cream.line }} />)}
            </View>
          );
        })}
      </View>
      <View style={s.about}>
        <Ink kind="small" color={t.cream.ink} style={s.dim}>
          Your word for {name}
        </Ink>
        <Ink kind="h3" color={t.cream.ink} maxFontSizeMultiplier={1.2}>
          {word}
        </Ink>
        <Ink kind="small" color={at !== undefined && at <= GUESSES ? '#4F6B3C' : t.cream.ink}>
          {name} {says}
        </Ink>
      </View>
    </View>
  );
}
/** Always on cream paper, by day and by night. */
const MINI = { here: '#7FA05F', there: '#E3B24A', no: '#D8C8B6' };

function Hide({ p, onHide }: { p: Playing; onHide: (word: string, hint: string) => void }) {
  const { them, game } = p;
  const t = usePaper();
  const [word, setWord] = useState('');
  const [hint, setHint] = useState('');
  const [n, setN] = useState(0);
  const clean = lettersOf(word);
  const some = useMemo(() => shuffled(HIDE, game?.d.setup.seed ?? 1).slice(0, 4), [game?.d.setup.seed]);
  const long = clean.length > LONGEST;
  return (
    <View style={s.hide}>
      <Ink kind="h1" center>
        A word for {them.name}
      </Ink>
      <Shake n={n}>
        <Field kind="h1" value={word} onChangeText={setWord} placeholder="what is it?" maxLength={16} autoCorrect={false} autoCapitalize="characters" accessibilityLabel="The word you hide" textAlign="center" />
      </Shake>
      <Ink kind="small" faint center>
        {long ? `A little shorter, please: ${LONGEST} letters at most.` : clean.length ? `${clean.length} letters` : `${SHORTEST} to ${LONGEST} letters. The best ones only the two of you know.`}
      </Ink>
      <View style={s.some}>
        {some.map((w, i) => (
          <Press key={w} label={w} tilt={((i * 3) % 4) - 1.4} onPress={() => { feel.tap(); setWord(w); }} style={[s.slip, { backgroundColor: t[(['butter', 'blush', 'sage', 'marina'] as const)[i]].bg }, rest(t, 1)]}>
            <Ink kind="bold" color={t[(['butter', 'blush', 'sage', 'marina'] as const)[i]].ink}>
              {w.toLowerCase()}
            </Ink>
          </Press>
        ))}
      </View>
      <Field value={hint} onChangeText={setHint} placeholder="a hint, if you are kind" maxLength={60} accessibilityLabel="A hint" textAlign="center" />
      <Label
        title="Hide it"
        style={s.go}
        onPress={() => {
          if (clean.length >= SHORTEST && !long) return onHide(clean, hint.trim());
          feel.oops();
          setN(n + 1);
        }}
      />
    </View>
  );
}

export function WordBoard({ p, width }: { p: Playing; width: number }) {
  const { game, moves, uid, them, play } = p;
  const mine = keptBy<Hidden>(moves, uid);
  const theirs = keptBy<Hidden>(moves, them.uid);
  const [typed, setTyped] = useState('');
  const [n, setN] = useState(0);
  // What was there when I came needs not turn over again.
  const seen = useRef(mine?.tries.length ?? 0);
  const word = theirs?.word ?? '';
  const tries = useMemo(() => mine?.tries ?? [], [mine?.tries]);
  const took = word ? needed(tries, word) : undefined;
  const their = mine && theirs ? needed(theirs.tries, mine.word) : undefined;
  const still = their === undefined;
  const [shown, setShown] = useState(took !== undefined);
  useEffect(() => {
    if (took === undefined) return setShown(false);
    if (shown) return;
    // The last word turns over first.
    const f = setTimeout(() => {
      setShown(true);
      // If it ends the game as well, there is a bigger sound for that.
      if (still) (took <= GUESSES ? feel.yay : feel.oops)();
    }, settles(word.length));
    return () => clearTimeout(f);
  }, [shown, still, took, word.length]);
  // The keys only learn what the tiles have already said.
  const [told, setTold] = useState(tries.length);
  useEffect(() => {
    const f = setTimeout(() => setTold(tries.length), told < tries.length ? word.length * TURN + 200 : 0);
    return () => clearTimeout(f);
  }, [told, tries.length, word.length]);
  const best = new Map<string, Mark>();
  for (const g of tries.slice(0, told)) marksOf(g, word).forEach((k, i) => {
    const old = best.get(g[i]);
    if (k === 'here' || !old || (k === 'there' && old === 'no')) best.set(g[i], k);
  });
  const onKey = (k: string) => {
    if (!word || took !== undefined) return;
    if (k === '<') return setTyped((v) => v.slice(0, -1));
    if (k !== '>') return setTyped((v) => (v.length < word.length ? v + k : v));
    if (typed.length < word.length) {
      feel.oops();
      return setN((v) => v + 1);
    }
    play({ ...mine!, tries: [...tries, typed] } satisfies Hidden, true);
    setTyped('');
  };

  if (!game) return null;
  if (!mine) return <Hide p={p} onHide={(w, hint) => { feel.paper(); play({ word: w, tries: [], ...(hint ? { hint } : {}) } satisfies Hidden, true); }} />;
  if (!theirs) {
    return (
      <Animated.View entering={FadeIn.duration(260)} style={s.wait}>
        <Ink kind="h2" center>
          “{mine.word.toLowerCase()}” is hidden
        </Ink>
        <Ink soft center>
          {them.name} is still looking for one for you. You hear it when it is there.
        </Ink>
      </Animated.View>
    );
  }
  const gap = 6;
  const size = Math.min(52, (width - gap * (word.length - 1) - 8) / word.length);
  const over = took !== undefined;
  return (
    <View style={s.all}>
      {theirs.hint ? (
        <Ink kind="hand" center soft>
          {theirs.hint}
        </Ink>
      ) : null}
      <Animated.View layout={GLIDE} style={s.grid}>
        {/* Once it is over nobody needs the empty rows. */}
        {Array.from({ length: over && shown ? tries.length : GUESSES }, (_, row) => {
          const g = tries[row];
          const now = !over && row === tries.length;
          const m = g ? marksOf(g, word) : undefined;
          const line = (
            <Animated.View key={row} exiting={g ? undefined : FadeOut.duration(160)} style={[s.row, { gap }]}>
              {Array.from({ length: word.length }, (_, i) => <Tile key={i} i={i} size={size} letter={g?.[i] ?? (now ? typed[i] ?? '' : '')} mark={m?.[i]} fresh={row >= seen.current} now={now} />)}
            </Animated.View>
          );
          return now ? <Shake key={row} n={n}>{line}</Shake> : line;
        })}
      </Animated.View>
      {over && shown ? (
        // The empty rows go first.
        <Animated.View entering={FadeIn.delay(150).duration(260)} style={s.end}>
          <Ink kind="h1" center>
            {took <= GUESSES ? (took === 1 ? 'In one! You know each other' : `Found in ${took}`) : `It was “${word.toLowerCase()}”`}
          </Ink>
        </Animated.View>
      ) : (
        <Animated.View exiting={FadeOut.duration(160)} style={s.keep}>
          <Keys width={width} best={best} onKey={onKey} />
        </Animated.View>
      )}
      <Animated.View layout={GLIDE}>
        <Theirs tries={theirs.tries} word={mine.word} name={them.name} />
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  all: { gap: 16, alignItems: 'center' },
  fill: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 },
  side: { ...StyleSheet.absoluteFill, borderRadius: 3, alignItems: 'center', justifyContent: 'center', backfaceVisibility: 'hidden' },
  grid: { gap: 6, alignItems: 'center' },
  row: { flexDirection: 'row', justifyContent: 'center' },
  keys: { alignSelf: 'stretch', paddingTop: 4 },
  key: { height: 46, borderRadius: 3, alignItems: 'center', justifyContent: 'center' },
  theirs: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 10, paddingLeft: 14, paddingRight: 18, borderRadius: 3, transform: [{ rotate: '-0.6deg' }] },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  mini: { gap: 2 },
  miniRow: { flexDirection: 'row', gap: 2 },
  about: { gap: 1 },
  dim: { opacity: 0.7 },
  hide: { gap: 16, paddingTop: 8, paddingHorizontal: 6 },
  some: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 },
  slip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 2 },
  go: { alignSelf: 'center', marginTop: 4 },
  wait: { paddingVertical: 60, paddingHorizontal: 20, gap: 10 },
  keep: { alignSelf: 'stretch' },
  end: { paddingTop: 12, paddingBottom: 8 },
});
