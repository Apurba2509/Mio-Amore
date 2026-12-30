/**
 * Head, belly, feet. Two strips of paper wander back and forth, and only the ends of the lines look
 * out from under the fold. When both are full they are unfolded, one part after the other.
 */
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { kv } from '@/data';
import type { Drawing } from '@/data/types';
import { DoodlePad, InkView } from '@/features/chat/Ink';
import { say } from '@/features/chat/send';
import { feel } from '@/feel';
import { Fibre, Ink, rest, Stitched, usePaper } from '@/paper/kit';
import { slip } from '@/paper/Over';

import { above, canDraw, type Folded, PARTS, PEEK, ROOM, strip, TALL, whole } from '../fold';
import { keptBy } from '../table';
import type { Playing } from '../useGame';

const NEXT = { head: 'Let the neck run over the lower line.', belly: 'Go on where the lines end, and let the legs run over the lower line.', feet: 'Go on where the lines end.' };

/** A strip that lies there folded: as many layers as there are parts on it. */
const Packet = memo(function Packet({ n, w }: { n: number; w: number }) {
  const t = usePaper();
  return (
    <View style={{ width: w, height: w * 0.62 + 14 }}>
      {Array.from({ length: Math.max(1, n) }, (_, i) => (
        <View key={i} style={[s.layer, { top: 12 - i * 5, width: w, height: w * 0.58, backgroundColor: t.cream.bg, transform: [{ rotate: `${(i % 2 ? 1 : -1) * 1.2}deg` }] }, rest(t, 1)]}>
          <View style={s.under}>
            <Fibre card strength={0.8} />
          </View>
        </View>
      ))}
      <Svg width={w} height={w * 0.62} style={s.lines as never}>
        <Path d={`M6 ${w * 0.5}H${w - 6}`} stroke={t.cream.line} strokeWidth={1.6} strokeDasharray="6 5" strokeLinecap="round" />
        <Path d={`M${w * 0.42} ${w * 0.5}V${w * 0.6}M${w * 0.57} ${w * 0.5}V${w * 0.6}`} stroke="#B0223C" strokeWidth={4} strokeLinecap="round" />
      </Svg>
    </View>
  );
});

/** One part folds down from the one above it. */
function Part({ ink, i, w, go, wait }: { ink?: Drawing; i: number; w: number; go: boolean; wait: number }) {
  const t = usePaper();
  const p = useSharedValue(go && i ? 0 : 1);
  useEffect(() => {
    if (!go || !i) return;
    p.set(withDelay(wait, withTiming(1, { duration: 620, easing: Easing.inOut(Easing.cubic) })));
    const f = setTimeout(feel.paper, wait);
    return () => clearTimeout(f);
  }, [go, i, p, wait]);
  const h = (w * TALL) / 1000;
  const edge = (w * PEEK) / 1000;
  const a = useAnimatedStyle(() => ({ opacity: p.get() > 0.02 ? 1 : 0, transform: [{ perspective: 900 }, { rotateX: `${(1 - p.get()) * 172}deg` }] }));
  const back = useAnimatedStyle(() => ({ opacity: p.get() < 0.48 ? 1 : 0 }));
  return (
    <Animated.View style={[s.part, { width: w, height: h - (i < PARTS.length - 1 ? edge : 0), backgroundColor: i % 2 ? '#F6EAD3' : t.cream.bg, zIndex: PARTS.length - i }, a]}>
      <View style={s.under}>
        <Fibre card strength={0.8} />
      </View>
      {ink ? (
        <View style={s.clip}>
          <InkView ink={ink} width={w} />
        </View>
      ) : null}
      {/* As long as it is folded one sees the back of the paper. */}
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#EADCC2' }, back]} />
      {i ? (
        <Svg width={w} height={3} style={s.fold as never}>
          <Path d={`M0 1.5H${w}`} stroke="#C9B49E" strokeWidth={1.4} strokeDasharray="6 5" />
        </Svg>
      ) : null}
    </Animated.View>
  );
}

export function FoldBoard({ p, width }: { p: Playing; width: number }) {
  const t = usePaper();
  const { game, moves, uid, me, them, play } = p;
  const id = game?.id ?? '';
  const mine = keptBy<Folded>(moves, uid);
  const theirs = keptBy<Folded>(moves, them.uid);
  const i = mine?.s.length ?? 0;
  const place = `page:sheet:${id}:${i}`;
  const start = useMemo(() => JSON.parse(kv.get(place) ?? 'null') as Drawing | null, [place]);
  const draft = useRef(place);
  draft.current = place;
  const both = i === PARTS.length && theirs?.s.length === PARTS.length;
  // Unfolded before my eyes once. After that it lies open.
  const open = `page:unfolded:${id}`;
  const [go] = useState(() => !kv.get(open));
  useEffect(() => {
    if (both) kv.set(open, '1');
  }, [both, open]);
  const strips = useMemo(() => (both ? [strip(mine, theirs), strip(theirs, mine)] : []), [both, mine, theirs]);
  if (!game) return null;

  if (both) {
    const w = Math.floor((width - 18) / 2);
    return (
      <View style={s.all}>
        <View style={s.two}>
          {strips.map((parts, k) => (
            <View key={k} style={s.one}>
              <View style={rest(t, 2)}>
                {parts.map((ink, n) => <Part key={n} ink={ink} i={n} w={w} go={go} wait={(k ? 700 : 0) + 900 + (n - 1) * 1300} />)}
              </View>
              <Animated.View entering={FadeIn.delay(go ? 3600 : 0).duration(300)} style={s.below}>
                {/* This hand writes over its own edge. */}
                <Ink kind="handSmall" center soft style={s.names}>
                  {k ? `${them.name}, ${me.name}, ${them.name}` : `${me.name}, ${them.name}, ${me.name}`}
                </Ink>
                <Stitched
                  title="Into the chat"
                  onPress={() => {
                    say({ t: 'doodle', ink: whole(parts) });
                    slip({ keep: 'heart', title: 'It hangs in the chat', body: `So ${them.name} can look at it again.` });
                  }}
                  style={s.mid}
                />
              </Animated.View>
            </View>
          ))}
        </View>
      </View>
    );
  }
  if (!canDraw(mine, theirs)) {
    const waits = i === PARTS.length ? `${them.name} still has to draw the ${PARTS[theirs?.s.length ?? 0]}. Then both of them are unfolded.` : `As soon as ${them.name} has drawn the ${PARTS[i - 1]}, that paper comes to you, and you draw the ${PARTS[i]}.`;
    return (
      <Animated.View entering={FadeIn.duration(260)} style={s.wait}>
        <Packet n={i} w={150} />
        <Ink kind="h2" center>
          Folded away
        </Ink>
        <Ink soft center>
          {waits}
        </Ink>
      </Animated.View>
    );
  }
  const part = PARTS[i];
  return (
    <Animated.View key={i} entering={FadeIn.duration(260)} style={s.draw}>
      <View style={s.words}>
        <Ink kind="h1" center>
          {i === 0 ? 'Draw a head' : i === 1 ? 'Draw the belly' : 'Now the feet'}
        </Ink>
        <Ink kind="small" soft center>
          {NEXT[part]}
        </Ink>
      </View>
      <DoodlePad
        plain
        to={them.name}
        start={start ?? undefined}
        strip={{ tall: TALL, peek: PEEK, above: above(mine, theirs), on: i < PARTS.length - 1, most: ROOM }}
        hint={i === 0 ? 'an animal, a person, a cloud?' : ''}
        button="Fold it"
        onChange={(ink) => kv.set(draft.current, JSON.stringify(ink))}
        onDone={(ink) => {
          kv.remove(place);
          feel.paper();
          play({ s: [...(mine?.s ?? []), ink] } satisfies Folded, true);
        }}
      />
    </Animated.View>
  );
}

const s = StyleSheet.create({
  all: { gap: 14, paddingTop: 4 },
  two: { flexDirection: 'row', justifyContent: 'space-between', gap: 18 },
  one: { alignItems: 'center', gap: 12 },
  below: { gap: 6 },
  names: { paddingHorizontal: 8 },
  part: { transformOrigin: 'top', overflow: 'hidden' },
  clip: { overflow: 'hidden' },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  fold: { position: 'absolute', left: 0, top: -1 },
  mid: { alignSelf: 'center' },
  wait: { alignItems: 'center', gap: 14, paddingVertical: 40, paddingHorizontal: 24 },
  layer: { position: 'absolute', left: 0, borderRadius: 2 },
  lines: { position: 'absolute', left: 0, top: 6, pointerEvents: 'none' },
  draw: { gap: 14 },
  words: { gap: 4 },
});
