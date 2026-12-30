/**
 * Where the two of you sit. Whoever is at the table right now looks across it. Tap your own otter
 * and throw something: a kiss, or something less friendly. It flies over the table on both phones,
 * and if the other one is not there it waits for them like any other kiss.
 */
import { type ComponentRef, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useDerivedValue, useSharedValue, withSequence, withSpring, withTiming, ZoomIn } from 'react-native-reanimated';

import { TOUCHES } from '@/content/touches';
import { live, type Someone, store, useLive, useSession } from '@/data';
import type { TouchKind } from '@/data/types';
import { onTouched } from '@/features/arrivals';
import { REACT } from '@/features/home/casting';
import { feel } from '@/feel';
import { useStayOn } from '@/lib/stay';
import type { KeepName } from '@/paper/keep';
import { Ink, Keep, Thread } from '@/paper/kit';
import { Portrait } from '@/paper/portrait';
import { toss } from '@/paper/Throw';
import { useAwake } from '@/scene/clock';
import { SPRING } from '@/theme';

type Mood = 'glad' | 'sad' | undefined;
type Box = ComponentRef<typeof View>;

function Seat({ who, turn, count, colour, mood, hit, here, note, onPress, box }: { who: Someone; turn: boolean; count?: number; colour: string; mood: Mood; /** What has just landed on them. */ hit?: { k: TouchKind; n: number }; here?: boolean; note?: string; onPress?: () => void; box: React.RefObject<Box | null> }) {
  const p = useDerivedValue(() => withSpring(turn ? 1 : 0, SPRING.bouncy));
  const jolt = useSharedValue(0);
  useEffect(() => {
    if (hit) jolt.set(withSequence(withTiming(1, { duration: 70 }), withSpring(0, SPRING.bouncy)));
  }, [hit, jolt]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: -5 * p.get() + 7 * jolt.get() }, { rotate: `${jolt.get() * 7}deg` }, { scale: 1 + 0.08 * p.get() - 0.09 * jolt.get() }] }));
  const face = hit ? REACT[hit.k] : { eyes: mood === 'glad' ? 'happy' : mood === 'sad' ? 'teary_sad' : turn ? 'dot' : here === false ? 'sleep' : 'side', mouth: mood === 'glad' ? 'smile' : 'w' } as const;
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={onPress ? `${who.name}, you. Throw something` : who.name} disabled={!onPress} onPress={onPress} style={s.seat}>
      <View ref={box} collapsable={false}>
        <Animated.View style={a}>
          <Portrait cast={{ ...who.look, blush: 1, ...face }} size={74} />
        </Animated.View>
      </View>
      <Ink kind="small" numberOfLines={1}>
        {who.name}
        {count !== undefined ? `  ${count}` : ''}
      </Ink>
      {/* As high with words as with a thread, or the board below would jump at every turn. */}
      <View style={s.foot}>
        {note ? (
          <Ink kind="tiny" faint maxFontSizeMultiplier={1.2}>
            {note}
          </Ink>
        ) : turn ? (
          <Thread width={56} color={colour} />
        ) : null}
      </View>
    </Pressable>
  );
}

export function Seats({ id, me, them, turn, over, counts, colours, moods, hush, children }: { id: string; me: Someone; them: Someone; turn: 'me' | 'them' | 'over'; over: boolean; counts?: [number, number]; colours: [string, string]; moods: [Mood, Mood]; /** Without the hint that one can throw a kiss, where one throws something else already. */ hush?: boolean; /** What is said between them. */ children: ReactNode }) {
  const { demo } = useSession();
  const awake = useAwake();
  const { theirs, online } = useLive();
  const there = demo || (online && theirs?.at === id);
  const [open, setOpen] = useState(false);
  const [hits, setHits] = useState<{ me?: { k: TouchKind; n: number }; them?: { k: TouchKind; n: number } }>({});
  const mine = useRef<Box>(null);
  const their = useRef<Box>(null);
  const last = useRef(0);

  // While the other one aims or draws, nobody touches this screen. It must not go dark over that.
  useStayOn(awake && there && !over);
  // "At the table" on the other phone, for as long as I look at it.
  useEffect(() => {
    if (!awake) return;
    live.set({ at: id }, true);
    return () => live.set({ at: undefined, n: undefined }, true);
  }, [awake, id]);

  const fly = useCallback((k: TouchKind, from: 'me' | 'them') => {
    const keep = TOUCHES.find((x) => x.id === k)?.keep as KeepName | undefined;
    if (!keep) return;
    mine.current?.measureInWindow((ax, ay, aw, ah) => their.current?.measureInWindow((bx, by, bw, bh) => {
      const [a, b] = [{ x: ax + aw / 2, y: ay + ah * 0.55 }, { x: bx + bw / 2, y: by + bh * 0.55 }];
      toss({ keep, from: from === 'me' ? a : b, to: from === 'me' ? b : a });
    }));
    const n = ++last.current;
    // It takes a moment to cross the table, and a little longer to get over it.
    setTimeout(() => {
      setHits((h) => ({ ...h, [from === 'me' ? 'them' : 'me']: { k, n } }));
      if (from === 'them') feel.pop();
    }, 600);
    setTimeout(() => setHits((h) => (h[from === 'me' ? 'them' : 'me']?.n === n ? { ...h, [from === 'me' ? 'them' : 'me']: undefined } : h)), 2300);
  }, []);
  useEffect(() => onTouched((k) => fly(k, 'them')), [fly]);

  const say = turn === 'me' && !over;
  return (
    <View style={s.all}>
      <View style={s.row}>
        <Seat box={mine} who={me} turn={say} count={counts?.[0]} colour={colours[0]} mood={moods[0]} hit={hits.me} onPress={() => { feel.tap(); setOpen(!open); }} note={!open && !say && !over && !hits.me && !hush ? 'tap to throw' : undefined} />
        <View style={s.say}>{children}</View>
        <Seat box={their} who={them} turn={turn === 'them' && !over} count={counts?.[1]} colour={colours[1]} mood={moods[1]} hit={hits.them} here={there} note={there && !demo ? 'at the table' : undefined} />
      </View>
      {open ? (
        <Animated.View entering={FadeIn.duration(140)} exiting={FadeOut.duration(120)} style={s.tray}>
          {TOUCHES.map((g, i) => (
            <Animated.View key={g.id} entering={ZoomIn.delay(i * 28).springify().mass(0.6).damping(12).stiffness(240)}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Throw ${g.says}`}
                hitSlop={4}
                onPress={() => {
                  feel.pop();
                  fly(g.id, 'me');
                  store.put('touch', { k: g.id, n: 1 });
                }}>
                <Keep name={g.keep} size={50} />
              </Pressable>
            </Animated.View>
          ))}
        </Animated.View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  all: { zIndex: 10 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  seat: { width: 96, alignItems: 'center' },
  foot: { height: 18, justifyContent: 'center' },
  say: { flex: 1, alignItems: 'center' },
  tray: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, paddingTop: 6 },
});
