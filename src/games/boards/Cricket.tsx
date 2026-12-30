/**
 * Hand cricket. Two knitted gloves swing three times and open in the same moment. As long as only one
 * of you has chosen, the other one sees that there is something, but not what.
 */
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming, ZoomIn } from 'react-native-reanimated';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import { kv, type Someone, useLive, useSession } from '@/data';
import { buzz, feel, play as sound } from '@/feel';
import { burst } from '@/paper/Burst';
import { Fibre, Ink, Press, rest, usePaper } from '@/paper/kit';
import { SPRING } from '@/theme';

import { BALLS, type Hands, may, OVER } from '../cricket';
import { Glove } from '../Glove';
import { keptBy, matchOf } from '../table';
import { ballsSeen, type Playing } from '../useGame';

/** Three swings, and then both hands are open for a while. */
const [SWING, OPEN] = [210, 1150];
const NUMBERS = [1, 2, 3, 4, 5, 6];
const overs = (balls: number) => `${Math.floor(balls / 6)}.${balls % 6}`;

/** Three stumps on a strip of grass. When somebody is out they fly. */
function Stumps({ down, size }: { down: boolean; size: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(down ? withSpring(1, SPRING.bouncy) : withTiming(0, { duration: 260 }));
  }, [down, p]);
  const lean = (k: number) => {
    'worklet';
    return { transform: [{ translateY: -p.get() * size * (k === 0 ? 0.1 : 0.03) }, { rotate: `${p.get() * k}deg` }] };
  };
  const [a, b, c] = [useAnimatedStyle(() => lean(-34)), useAnimatedStyle(() => lean(7)), useAnimatedStyle(() => lean(41))];
  const bail = useAnimatedStyle(() => ({ opacity: 1 - p.get() * 0.4, transform: [{ translateY: -p.get() * size * 0.62 }, { translateX: p.get() * size * 0.2 }, { rotate: `${p.get() * 210}deg` }] }));
  const stump = <View style={[s.stump, { width: size * 0.09, height: size * 0.8 }]} />;
  return (
    <View style={{ width: size * 0.6, height: size * 0.92, alignItems: 'center' }}>
      <Animated.View style={[s.bail, { width: size * 0.42 }, bail]} />
      <View style={s.three}>
        <Animated.View style={[s.foot, a]}>{stump}</Animated.View>
        <Animated.View style={[s.foot, b]}>{stump}</Animated.View>
        <Animated.View style={[s.foot, c]}>{stump}</Animated.View>
      </View>
    </View>
  );
}
const Bat = ({ size }: { size: number }) => (
  <Svg width={size * 0.5} height={size} viewBox="0 0 20 40">
    <Path d="M8.4 2.4H11.6V13H8.4Z" fill="#8E2036" />
    <Path d="M5.6 13H14.4Q15.4 13 15.4 15V34Q15.4 38 10 38T4.6 34V15Q4.6 13 5.6 13Z" fill="#D8B081" stroke="#A27443" strokeWidth={1} />
    <Path d="M10 15V36" stroke="#A27443" strokeOpacity={0.6} strokeWidth={1} />
  </Svg>
);
const Ball = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 20 20">
    <Circle cx={10} cy={10} r={8.6} fill="#B0223C" />
    <Path d="M4.4 3.6C7.6 7 7.6 13 4.4 16.4M15.6 3.6C12.4 7 12.4 13 15.6 16.4" stroke="#FFF1DA" strokeWidth={1.4} strokeDasharray="2 1.6" fill="none" />
  </Svg>
);

/** One of the two hands. It comes from its own side and swings with the other one. */
function Hand({ n, next, colour, size, left, swing, chosen }: { /** What it shows. 0: closed. */ n: number; /** What it will show in a moment. That hand is knitted while the closed one still swings, or it would open with a hitch. */ next: number; colour: string; size: number; left?: boolean; /** Add one, and it swings three times. */ swing: number; /** There is a number in it already. */ chosen: boolean }) {
  const y = useSharedValue(0);
  const pop = useSharedValue(1);
  const was = useRef(swing);
  useEffect(() => {
    if (was.current === swing) return;
    was.current = swing;
    const up = { duration: SWING * 0.45, easing: Easing.out(Easing.quad) };
    const down = { duration: SWING * 0.55, easing: Easing.in(Easing.quad) };
    y.set(withSequence(withTiming(-1, up), withTiming(0, down), withTiming(-1, up), withTiming(0, down), withTiming(-1, up), withTiming(0, down)));
  }, [swing, y]);
  useEffect(() => {
    pop.set(withSequence(withTiming(n ? 1.16 : 1, { duration: 70 }), withSpring(1, SPRING.squish)));
  }, [n, pop]);
  const near = useSharedValue(chosen ? 1 : 0);
  useEffect(() => {
    near.set(withSpring(chosen || n ? 1 : 0, SPRING.bouncy));
  }, [chosen, n, near]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: (left ? -1 : 1) * (1 - near.get()) * size * 0.26 }, { translateY: y.get() * size * 0.34 + (1 - near.get()) * size * 0.16 }, { rotate: `${(left ? 1 : -1) * (16 + y.get() * 15)}deg` }, { scale: pop.get() }, { scaleX: left ? 1 : -1 }] }));
  return (
    <Animated.View style={[s.hand, a]}>
      <View style={n ? s.unseen : undefined}>
        <Glove n={0} color={colour} size={size} />
      </View>
      <View style={[StyleSheet.absoluteFill, n ? undefined : s.unseen]}>
        <Glove n={n || next || 5} color={colour} size={size} />
      </View>
    </Animated.View>
  );
}

export function CricketBoard({ p, width, colours, onShown }: { p: Playing; width: number; colours: Record<string, string>; /** How many balls have been seen: the title above knows no more than that. */ onShown: (balls: number) => void }) {
  const t = usePaper();
  const { game, moves, uid, me, them, play } = p;
  const { demo } = useSession();
  const { theirs: live, online } = useLive();
  const id = game?.id ?? '';
  const there = demo || (online && live?.at === id);
  const mine = keptBy<Hands>(moves, uid)?.p ?? NONE;
  const other = keptBy<Hands>(moves, them.uid)?.p ?? NONE;
  const both = Math.min(mine.length, other.length);
  // Every ball is shown once. What was played before I came is played again, one after the other.
  const [shown, setShown] = useState(() => ballsSeen(id, mine.length, other.length));
  const [phase, setPhase] = useState<'wait' | 'swing' | 'open'>('wait');
  const [swing, setSwing] = useState(0);
  const now = game ? matchOf(game, moves, uid, them.uid, shown) : undefined;
  const next = game && both > shown && now?.end === undefined ? matchOf(game, moves, uid, them.uid, shown + 1) : undefined;
  const more = !!next;
  useEffect(() => {
    if (phase !== 'wait' || !more) return;
    const f = setTimeout(() => {
      setPhase('swing');
      setSwing((n) => n + 1);
    }, 160);
    return () => clearTimeout(f);
  }, [more, phase]);
  const iBat = (m: { innings: 0 | 1 }) => (m.innings === 0) === (game?.d.setup.first === uid);
  useEffect(() => {
    if (phase !== 'swing' || !next) return;
    const beats = [1, 2, 3].map((i) => setTimeout(() => {
      buzz('light');
      if (i < 3) sound('tap', 0.3);
    }, i * SWING));
    const f = setTimeout(() => {
      const l = next.last!;
      const bat = (l.bat === 0) === (game!.d.setup.first === uid);
      setPhase('open');
      if (l.out) {
        sound('tock', 0.7);
        buzz('heavy');
        setTimeout(bat ? feel.oops : feel.yay, 180);
      } else {
        sound('bat', 0.3 + l.runs * 0.08);
        buzz(l.runs > 3 ? 'heavy' : 'medium');
        if (l.runs === 6 && bat) burst({ kind: 'sparkles', n: 16 });
      }
    }, SWING * 3);
    return () => [...beats, f].forEach(clearTimeout);
    // One ball is one ball, whatever else changes while it is in the air.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  useEffect(() => {
    if (phase !== 'open') return;
    const f = setTimeout(() => {
      kv.set(`page:seen:${id}`, String(shown + 1));
      setShown(shown + 1);
      onShown(shown + 1);
      setPhase('wait');
    }, OPEN);
    return () => clearTimeout(f);
  }, [id, onShown, phase, shown]);

  const choose = useCallback((n: number) => {
    feel.pop();
    play({ p: [...mine, n] } satisfies Hands, true);
  }, [mine, play]);
  if (!game || !now) return null;

  const m = phase === 'open' && next ? next : now;
  const l = phase === 'open' ? next?.last : undefined;
  const first = game.d.setup.first === uid;
  const myBat = iBat(phase === 'open' && l ? { innings: l.bat } : m);
  const [myRuns, theirRuns] = first ? m.runs : [m.runs[1], m.runs[0]];
  const [myBalls, theirBalls] = first ? m.faced : [m.faced[1], m.faced[0]];
  const ahead = mine.length - shown;
  const can = m.end === undefined && !more && may(mine.length, other.length, now, there);
  const waits = m.end === undefined && !more && ahead > 0;
  const soon = phase === 'swing' ? next?.last : undefined;
  const [mySoon, theirSoon] = soon ? (first ? [soon.a, soon.b] : [soon.b, soon.a]) : [0, 0];
  const [myN, theirN] = l ? (first ? [l.a, l.b] : [l.b, l.a]) : [0, 0];
  const size = Math.min(112, width * 0.29);
  const call = l && (l.out ? 'Out!' : l.runs === 6 ? 'Six!' : l.runs === 4 ? 'Four!' : `+${l.runs}`);
  const need = m.target !== undefined && m.end === undefined ? m.target - m.runs[1] : undefined;
  const says = m.end !== undefined ? ' '
    : l ? (l.out ? (myBat ? 'You are out.' : `${them.name} is out.`) : ' ')
      // As the man on the radio says it.
      : need !== undefined ? `${myBat ? 'You need' : `${them.name} needs`} ${need} ${need === 1 ? 'run' : 'runs'} from ${BALLS - m.faced[1]}.`
        : myBat ? `You bat. Do not show the same as ${them.name}.` : `You bowl. Show the same as ${them.name}.`;
  const score = (who: Someone, runs: number, balls: number, bats: boolean, own: boolean) => (
    <View style={[s.score, bats && m.end === undefined ? undefined : s.dim]} accessible accessibilityLabel={`${own ? 'You' : who.name}: ${runs} runs in ${overs(balls)} overs${bats ? ', batting' : ''}`}>
      <View style={s.tool}>{bats ? <Bat size={26} /> : <Ball size={17} />}</View>
      <View>
        <Ink kind="small" color={t.sage.ink} numberOfLines={1}>
          {own ? 'You' : who.name}
        </Ink>
        <View style={s.runs}>
          <Ink kind="big" color={t.sage.ink} style={s.big} maxFontSizeMultiplier={1}>
            {runs}
          </Ink>
          <Ink kind="tiny" color={t.sage.ink} style={s.soft}>
            {overs(balls)}
          </Ink>
        </View>
      </View>
    </View>
  );
  return (
    <View style={[s.all, { width }]}>
      <View style={[s.pitch, { width, height: size * 2.35, backgroundColor: t.sage.bg }, rest(t, 2)]}>
        <View style={s.under}>
          <Fibre card strength={0.9} />
          {/* A strip that has been mown the other way, and the line one stands behind. */}
          <Svg width={width} height={size * 2.35}>
            <Rect x={width * 0.38} y={0} width={width * 0.24} height={size * 2.35} fill="#F1E3C4" fillOpacity={t.night ? 0.22 : 0.6} />
            <G stroke="#FFFFFF" strokeOpacity={0.75} strokeWidth={2} strokeDasharray="7 5" strokeLinecap="round">
              <Path d={`M${width * 0.31} ${size * 0.92}H${width * 0.69}`} />
            </G>
          </Svg>
        </View>
        <View style={s.board}>
          {score(me, myRuns, myBalls, myBat, true)}
          <View style={s.middle}>
            <Stumps down={!!l?.out} size={size * 0.62} />
          </View>
          {score(them, theirRuns, theirBalls, !myBat, false)}
        </View>
        <View style={s.hands}>
          <Hand n={myN} next={mySoon} colour={colours[uid]} size={size} left swing={swing} chosen={ahead > 0 || phase !== 'wait'} />
          <View style={s.call}>
            {call ? (
              <Animated.View key={`${shown}`} entering={ZoomIn.springify().mass(0.6).damping(10).stiffness(230)} exiting={FadeOut.duration(140)}>
                <Ink kind="big" center color={l.out ? '#B0223C' : t.sage.ink} maxFontSizeMultiplier={1} numberOfLines={1}>
                  {call}
                </Ink>
              </Animated.View>
            ) : null}
          </View>
          <Hand n={theirN} next={theirSoon} colour={colours[them.uid ?? 'nobody']} size={size} swing={swing} chosen={other.length > shown || phase !== 'wait'} />
        </View>
      </View>
      <View style={s.says}>
        <Animated.View key={says} entering={FadeIn.duration(180)}>
          <Ink kind="small" center soft>
            {says}
          </Ink>
        </Animated.View>
      </View>
      {m.end === undefined ? (
        <View style={s.keys} accessibilityRole="radiogroup">
          {NUMBERS.map((n, i) => {
            const mineNow = waits && mine[mine.length - 1] === n;
            return (
              <Press key={n} label={`Show ${n}`} tilt={((i * 3) % 4) - 1.4} onPress={can ? () => choose(n) : undefined} style={[s.key, { width: (Math.min(width, 420) - 5 * 7) / 6, backgroundColor: t.cream.bg, opacity: can || mineNow ? 1 : 0.5 }, rest(t, mineNow ? 2 : 1), mineNow && !there ? undefined : mineNow && s.up]}>
                <View style={s.under}>
                  <Fibre card strength={0.8} />
                </View>
                <Glove n={n} color={colours[uid]} size={36} />
                <Ink kind="h3" color={t.cream.ink} maxFontSizeMultiplier={1}>
                  {n}
                </Ink>
              </Press>
            );
          })}
        </View>
      ) : null}
      <View style={s.says}>
        {waits ? (
          <Animated.View key={`${ahead}${there}`} entering={FadeIn.delay(140).duration(180)}>
            <Ink kind="small" center faint>
              {there ? `Your hand is closed. Now ${them.name}.` : ahead < OVER ? `${them.name} is not here. Choose up to ${OVER - ahead} more, they wait for them.` : `Six are chosen. Now it is up to ${them.name}.`}
            </Ink>
          </Animated.View>
        ) : other.length > shown && phase === 'wait' && can ? (
          <Animated.View entering={FadeIn.duration(180)}>
            <Ink kind="small" center faint>
              {them.name} has chosen. And you?
            </Ink>
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}
const NONE: number[] = [];
export const Bowled = memo(Stumps);

const s = StyleSheet.create({
  all: { gap: 10, alignItems: 'center' },
  pitch: { borderRadius: 4, overflow: 'hidden', paddingTop: 10 },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  board: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: 14 },
  middle: { alignItems: 'center', justifyContent: 'flex-end', paddingTop: 4 },
  score: { flexDirection: 'row', gap: 7, width: '36%', alignItems: 'center' },
  dim: { opacity: 0.66 },
  tool: { width: 18, height: 28, alignItems: 'center', justifyContent: 'center' },
  runs: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  big: { fontSize: 34, lineHeight: 38 },
  soft: { opacity: 0.8 },
  hands: { position: 'absolute', left: 0, right: 0, bottom: -18, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingHorizontal: 12 },
  hand: { transformOrigin: 'bottom' },
  unseen: { opacity: 0 },
  call: { flex: 1, alignItems: 'center', justifyContent: 'center', height: 92, marginBottom: 34 },
  three: { flexDirection: 'row', gap: 4 },
  foot: { transformOrigin: 'bottom' },
  stump: { backgroundColor: '#C99F6C', borderRadius: 3, borderWidth: 0.8, borderColor: '#8A5A36' },
  bail: { height: 4, borderRadius: 2, backgroundColor: '#8A5A36', marginBottom: 1 },
  says: { minHeight: 20, justifyContent: 'center' },
  keys: { flexDirection: 'row', gap: 7, justifyContent: 'center' },
  key: { alignItems: 'center', paddingTop: 7, paddingBottom: 3, borderRadius: 3, gap: 1 },
  up: { transform: [{ translateY: -7 }] },
});
