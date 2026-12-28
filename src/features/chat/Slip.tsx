/** One message: a slip torn off somebody's paper, a print, a sticker, a drawing, a folded note. */
import { type ComponentRef, memo, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Linking, Pressable, Image as RNImage, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, useExclusiveGestures, useLongPressGesture, usePanGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, { interpolate, type SharedValue, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import type { Someone } from '@/data';
import { FACES } from '@/features/home/casting';
import { usePicture } from '@/features/photos';
import { buzz, feel } from '@/feel';
import { clock, dayOf, relativeDay } from '@/lib/dates';
import { KEEP, type KeepName } from '@/paper/keep';
import { Fibre, Ink, Keep, Print, usePaper } from '@/paper/kit';
import { lift } from '@/paper/Lift';
import { Portrait } from '@/paper/portrait';
import type { CardName } from '@/paper/theme';
import { SPRING } from '@/theme';

import { rawPhoto } from './develop';
import { isNew } from './fresh';
import { InkView } from './Ink';
import { reactOf } from './look';
import { bigEmoji, gist, mostOf, ratioOf, type Row } from './rows';
import { Ticks, WAY_WORDS } from './Ticks';
import { VoiceNote } from './Voice';

const TORN = require('#/assets/paper/torn.png');
const CARD = require('#/assets/paper/card.png');
const PIECE = 256;

/** The torn side. One small picture, tinted like the paper, laid down as often as needed. */
const Torn = memo(function Torn({ color, left, down }: { color: string; left: boolean; /** Pieces, one below the other. */ down: number }) {
  return (
    <View style={[s.torn, left && s.flip]}>
      {/* Laid over it, so the paper alone decides how tall the slip is. */}
      <View style={s.pieces}>
        {Array.from({ length: down }, (_, i) => <RNImage key={i} source={TORN} fadeDuration={0} tintColor={color} style={s.piece} />)}
      </View>
    </View>
  );
});

/**
 * The same fibres as on any other paper (`Fibre`), but there is simply enough of it, and the rest is cut off.
 * `Fibre` measures the paper first and is drawn after that. For a page that scrolls by, everything twice.
 */
const Grain = memo(function Grain({ across, down }: { across: number; down: number }) {
  return (
    <View style={s.under}>
      {Array.from({ length: across * down }, (_, i) => <RNImage key={i} source={CARD} fadeDuration={0} style={[s.grain, { left: (i % across) * PIECE, top: Math.floor(i / across) * PIECE }]} />)}
    </View>
  );
});

/** Never two slips quite alike, and always the same one for the same message. */
const lean = (id: string) => (((id.charCodeAt(id.length - 1) * 7 + id.charCodeAt(id.length - 2)) % 11) - 5) * 0.11;

const LINK = /(https?:\/\/[^\s]+|www\.[^\s]+)/g;
function Words({ text, color, hand }: { text: string; color: string; hand?: boolean }) {
  const parts = useMemo(() => text.split(LINK), [text]);
  return (
    <Ink kind={hand ? 'hand' : 'body'} color={color}>
      {parts.length === 1 ? text : parts.map((p, i) => (i % 2 ? (
        <Text key={i} accessibilityRole="link" style={s.link} onPress={() => void Linking.openURL(p.startsWith('http') ? p : `https://${p}`).catch(() => {})}>
          {p}
        </Text>
      ) : p))}
    </Ink>
  );
}

/** A note folded twice, passed under the table. */
function Folded({ text, mine }: { text: string; mine: boolean }) {
  const t = usePaper();
  const [open, setOpen] = useState(false);
  const p = useSharedValue(0);
  const flap = useAnimatedStyle(() => ({ opacity: p.get() > 0.5 ? 0 : 1, transform: [{ perspective: 700 }, { rotateX: `${-p.get() * 178}deg` }] }));
  const words = useAnimatedStyle(() => ({ opacity: interpolate(p.get(), [0.45, 1], [0, 1]) }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={open ? text : 'A folded note'}
      onPress={() => {
        feel.paper();
        setOpen(!open);
        p.set(withSpring(open ? 0 : 1, { mass: 1, damping: 15, stiffness: 90 }));
      }}
      style={[s.note, { backgroundColor: t.cream.bg, minHeight: 104, boxShadow: `0px 3px 8px rgba(${t.shade},${t.night ? 0.5 : 0.2})` }]}>
      <View style={s.under}>
        <Fibre card strength={0.8} />
      </View>
      {open ? (
        <Animated.View style={words}>
          <Ink kind="hand" color={t.cream.ink}>
            {text}
          </Ink>
        </Animated.View>
      ) : null}
      <Animated.View style={[s.flap, { backgroundColor: t.cream.bg }, flap]}>
        <View style={s.under}>
          <Fibre card strength={1} />
        </View>
        <Svg width={60} height={26} style={s.crease as never}>
          <Path d="M2 3C18 9 40 9 58 3" stroke={t.cream.line} strokeWidth={1.4} fill="none" />
        </Svg>
        <Ink kind="handSmall" color="#8E2036">
          {mine ? 'your note' : 'for you'}
        </Ink>
      </Animated.View>
    </Pressable>
  );
}

function Photo({ row, caption, width }: { row: Extract<Row, { t: 'msg' }>; caption?: string; width: number }) {
  const { photo } = row.m.d;
  const source = usePicture(photo?.blob || undefined) ?? rawPhoto(row.id);
  const [away, setAway] = useState(false);
  const ratio = ratioOf(photo);
  const tilt = lean(row.id) * 3;
  // Until it is there, the empty print lies in its place. Nothing moves when the picture appears on it.
  const shown = source ?? (photo?.tiny ? { uri: photo.tiny } : undefined);
  return (
    <View style={s.photo}>
      <Print
        source={shown}
        caption={caption}
        width={width}
        ratio={ratio}
        tilt={tilt}
        away={away}
        onPress={source ? (from) => {
          setAway(true);
          lift({ source, caption, ratio: (photo?.w ?? 1) / (photo?.h ?? 1), from, tilt, onBack: () => setAway(false) });
        } : undefined}
      />
    </View>
  );
}

function Quote({ of, name, color }: { of: Extract<Row, { t: 'msg' }>['re']; name: string; color: string }) {
  return (
    <View style={[s.quote, { borderLeftColor: color }]}>
      <Ink kind="tiny" color={color}>
        {name}
      </Ink>
      <Ink kind="small" color={color} numberOfLines={2} style={s.quiet}>
        {gist(of)}
      </Ink>
    </View>
  );
}

export interface SlipProps {
  row: Extract<Row, { t: 'msg' }>;
  me: Someone;
  them: Someone;
  mine: CardName;
  theirs: CardName;
  width: number;
  /** Held: gets the place it lies in. */
  onHold?: (row: SlipProps['row'], at: { x: number; y: number; w: number; h: number }) => void;
  /** `at`: the middle of the message on the screen. */
  onLove?: (row: SlipProps['row'], at: { x: number; y: number }) => void;
  onAnswer?: (row: SlipProps['row']) => void;
  onQuote?: (id: string) => void;
}

/** Only what is written on it, without gestures. The menu shows the same thing again. */
export function SlipBody({ row, me, them, mine, theirs, width, onQuote }: SlipProps) {
  const t = usePaper();
  const { d } = row.m;
  const c = t[row.mine ? mine : theirs];
  const from = row.mine ? me : them;
  const most = mostOf(width);
  const re = d.re ? <Quote of={row.re} name={!row.re ? '' : row.re.by === me.uid ? me.name : them.name} color={c.ink} /> : null;
  const slip = (children: ReactNode, tall: number, wide = most) => (
    <View style={[s.slip, { flexDirection: row.mine ? 'row' : 'row-reverse', maxWidth: most, transform: [{ rotate: `${lean(row.id)}deg` }] }]}>
      {/* Two hard edges instead of a blur. A phone works a blur out again for every slip in every
          picture while one scrolls, and with a page full of them that halved the speed. */}
      <View style={[s.cast, s.far, row.mine ? s.tornRight : s.tornLeft, { backgroundColor: `rgba(${t.shade},${t.night ? 0.22 : 0.06})` }]} />
      <View style={[s.cast, s.near, row.mine ? s.tornRight : s.tornLeft, { backgroundColor: `rgba(${t.shade},${t.night ? 0.3 : 0.1})` }]} />
      <View style={[s.paper, s.pad, { backgroundColor: c.bg }]}>
        <Grain across={Math.min(2, Math.ceil(wide / PIECE))} down={Math.max(1, Math.ceil(tall / PIECE))} />
        {d.re ? <Pressable onPress={() => row.re && onQuote?.(row.re.id)}>{re}</Pressable> : null}
        {children}
      </View>
      <Torn color={c.bg} left={!row.mine} down={Math.max(1, Math.ceil(tall / PIECE))} />
    </View>
  );
  switch (d.t) {
    case 'sticker': {
      const keep = d.sticker && d.sticker in KEEP ? (d.sticker as KeepName) : undefined;
      return keep ? <Keep name={keep} size={128} /> : <Portrait cast={{ ...from.look, ...(FACES[d.sticker ?? ''] ?? FACES.happy) }} size={138} />;
    }
    case 'photo':
      return <Photo row={row} caption={d.text} width={Math.min(236, most)} />;
    case 'voice':
      return d.voice ? slip(<VoiceNote id={row.id} voice={d.voice} color={c.ink} />, 80) : null;
    case 'doodle':
      return d.ink ? (
        <View style={[s.drawing, { backgroundColor: t.cream.bg, transform: [{ rotate: `${lean(row.id) * 3}deg` }], boxShadow: `0px 3px 8px rgba(${t.shade},${t.night ? 0.5 : 0.18})` }]}>
          <View style={s.under}>
            <Fibre card strength={0.8} />
          </View>
          <InkView ink={d.ink} width={Math.min(232, most)} />
        </View>
      ) : null;
    case 'note':
      return <Folded text={d.text ?? ''} mine={row.mine} />;
    default:
      return bigEmoji(d.text) && !d.re ? <Text style={s.emoji}>{d.text}</Text> : slip(<Words text={d.text ?? ''} color={c.ink} />, 44 + (d.text?.length ?? 0) * 1.1 + (d.text?.split('\n').length ?? 0) * 24 + (d.re ? 60 : 0), d.re ? most : 40 + (d.text?.length ?? 0) * 11);
  }
}

/** It shows that letting go now answers. Only there while somebody pulls. */
function Back({ x, color }: { x: SharedValue<number>; color: string }) {
  const arrow = useAnimatedStyle(() => ({ opacity: Math.min(1, x.get() / 50), transform: [{ translateX: Math.min(0, x.get() - 56) * 0.5 }, { scale: 0.7 + 0.3 * Math.min(1, x.get() / 56) }] }));
  return (
    <Animated.View style={[s.arrow, arrow]}>
      <Svg width={26} height={22}>
        <Path d="M23 17C22 9 16 7 6 8.6M12 2.6C9.5 5 7 7 4 8.8C7 10.4 9.6 12.6 11.4 15.4" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    </Animated.View>
  );
}

export const Slip = memo(function Slip(p: SlipProps) {
  const { row, me, them } = p;
  const box = useRef<ComponentRef<typeof View>>(null);
  const x = useSharedValue(0);
  const press = useSharedValue(0);
  const pulled = useSharedValue(false);
  const still = useReducedMotion();
  // One that has only just come gets a row of its own (`key`, where the list draws it), and is invisible from
  // its very first picture on. Otherwise it is seen, gone, and seen again. All others use the rows of others
  // again, and for them nothing at all happens here: while somebody scrolls there is no time for it.
  const [unborn] = useState(() => !still && isNew(row.id));
  const born = useSharedValue(unborn ? 0 : 1);
  useEffect(() => {
    if (unborn) born.set(withSpring(1, { mass: 0.8, damping: 15, stiffness: 210 }));
  }, [born, unborn]);

  // What fingers can do here is laid down once, and always asks for the message that lies here by then. Made
  // anew with every message, the phone has to be told about all three of them again, for each row that
  // comes into sight, and does not keep up with somebody who scrolls fast.
  const now = useRef(p);
  useLayoutEffect(() => {
    now.current = p;
  }, [p]);
  const [pulling, setPulling] = useState(false);
  const can = useMemo(() => {
    const at = (f: (x: number, y: number, w: number, h: number) => void) => box.current?.measureInWindow(f);
    const hold = () => {
      buzz('medium');
      at((bx, by, w, h) => now.current.onHold?.(now.current.row, { x: bx, y: by, w, h }));
    };
    const love = () => at((bx, by, w, h) => now.current.onLove?.(now.current.row, { x: bx + w / 2, y: by + h / 2 }));
    const answer = () => now.current.onAnswer?.(now.current.row);
    return {
      hold,
      love,
      answer,
      pan: {
        activeOffsetX: 16,
        failOffsetY: [-10, 10] as [number, number],
        failOffsetX: -8,
        onActivate: () => {
          'worklet';
          scheduleOnRN(setPulling, true);
        },
        onUpdate: (e: { translationX: number }) => {
          'worklet';
          const d = Math.max(0, e.translationX);
          x.set(d < 56 ? d : 56 + (d - 56) * 0.22);
          if (d > 56 !== pulled.get()) {
            pulled.set(d > 56);
            if (d > 56) scheduleOnRN(buzz, 'light');
          }
        },
        onFinalize: () => {
          'worklet';
          if (pulled.get()) scheduleOnRN(answer);
          pulled.set(false);
          if (x.get()) x.set(withSpring(0, SPRING.bouncy, (done) => {
            'worklet';
            if (done) scheduleOnRN(setPulling, false);
          }));
        },
      },
      long: {
        minDuration: 300,
        maxDistance: 12,
        onBegin: () => {
          'worklet';
          press.set(withTiming(1, { duration: 280 }));
        },
        onActivate: () => {
          'worklet';
          scheduleOnRN(hold);
        },
        onFinalize: () => {
          'worklet';
          press.set(withSpring(0, SPRING.squish));
        },
      },
      twice: {
        numberOfTaps: 2,
        maxDuration: 260,
        onDeactivate: (e: { canceled: boolean }) => {
          'worklet';
          if (!e.canceled) scheduleOnRN(love);
        },
      },
    };
  }, [press, pulled, x]);
  const g = useSimultaneousGestures(usePanGesture(can.pan), useExclusiveGestures(useTapGesture(can.twice), useLongPressGesture(can.long)));
  // Which side it comes from. It never changes for one that is new, and the others do not come from anywhere.
  const [from] = useState(row.mine ? 1 : -1);
  const move = useAnimatedStyle(() => {
    const b = born.get();
    return { opacity: Math.min(1, b * 2.5), transform: [{ translateX: x.get() + from * 34 * (1 - b) }, { translateY: 40 * (1 - b) }, { rotate: `${from * 5 * (1 - b)}deg` }, { scale: (1 - 0.025 * press.get()) * (0.84 + 0.16 * b) }] };
  });
  const say = `${row.mine ? 'You' : them.name}: ${gist(row.m)}, ${clock(row.m.at)}${row.way ? `, ${WAY_WORDS[row.way]}` : ''}`;
  const t = usePaper();
  return (
    <View style={[s.line, row.mine ? s.right : s.left, row.last && s.end]}>
      {pulling ? <Back x={x} color={t.soft} /> : null}
      <GestureDetector gesture={g}>
        <Animated.View style={move}>
          <View ref={box} collapsable={false} accessible accessibilityLabel={say} accessibilityActions={ACTIONS} onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'love' ? can.love() : e.nativeEvent.actionName === 'answer' ? can.answer() : can.hold())}>
            <SlipBody {...p} />
          </View>
          {/* Beside it, not below: how far something has come must never move what lies on the page. */}
          {row.ticks && row.way && !row.last && !row.m.me ? (
            <View style={[s.beside, row.reacts.length > 0 && s.higher]}>
              <Ticks id={row.id} at={row.m.at} way={row.way} />
            </View>
          ) : null}
          {row.reacts.length ? (
            <View style={[s.reacts, row.mine ? s.onLeft : s.onRight]}>
              {row.reacts.map((r) => {
                const k = reactOf(r.e);
                const look = r.by === me.uid ? me.look : them.look;
                return k?.keep ? <Keep key={r.by} name={k.keep} size={38} /> : k?.face ? <Portrait key={r.by} cast={{ ...look, ...k.face }} size={36} crop="face" /> : null;
              })}
            </View>
          ) : null}
        </Animated.View>
      </GestureDetector>
      {row.m.me ? (
        <View style={s.foot}>
          <Ink kind="tiny" color={t.night ? '#F08A98' : t.cherry}>
            {row.opens ? `only you see this. It goes out ${relativeDay(dayOf(row.opens)).replace(/^[TY]/, (c) => c.toLowerCase())}, ${clock(row.opens)}` : 'only you see this'}
          </Ink>
        </View>
      ) : row.last ? (
        <View style={[s.foot, row.reacts.length > 0 && s.lower, { flexDirection: row.mine ? 'row' : 'row-reverse' }]}>
          <Ink kind="tiny" faint>
            {clock(row.m.at)}
          </Ink>
          {row.ticks && row.way ? <Ticks id={row.id} at={row.m.at} way={row.way} /> : null}
        </View>
      ) : null}
    </View>
  );
});
const ACTIONS = [{ name: 'love', label: 'Love it' }, { name: 'answer', label: 'Answer' }, { name: 'longpress', label: 'More' }];


const s = StyleSheet.create({
  line: { paddingHorizontal: 14, marginTop: 3 },
  left: { alignItems: 'flex-start' },
  right: { alignItems: 'flex-end' },
  // Below the last one, not above the first one: so whoever is equally tall stays it, wherever it lies.
  end: { paddingBottom: 9 },
  slip: { alignItems: 'stretch' },
  paper: { borderRadius: 3, flexShrink: 1 },
  cast: { position: 'absolute', borderRadius: 3 },
  far: { top: 4, bottom: -2.6 },
  near: { top: 4, bottom: -1.2 },
  // It ends before the torn side does. The holes in the paper would show it.
  tornRight: { left: 0.4, right: 9 },
  tornLeft: { left: 9, right: 0.4 },
  pad: { paddingHorizontal: 13, paddingTop: 7, paddingBottom: 9 },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', borderRadius: 3, pointerEvents: 'none' },
  grain: { position: 'absolute', width: PIECE, height: PIECE, opacity: 0.75 },
  torn: { width: 8, overflow: 'hidden', marginLeft: -0.6 },
  pieces: { position: 'absolute', left: 0, top: 0 },
  piece: { width: 8, height: PIECE },
  flip: { transform: [{ scaleX: -1 }], marginLeft: 0, marginRight: -0.6 },
  link: { textDecorationLine: 'underline' },
  emoji: { fontSize: 46, lineHeight: 58 },
  photo: { paddingTop: 12, paddingBottom: 6 },
  drawing: { borderRadius: 3, overflow: 'hidden' },
  note: { width: 210, padding: 16, borderRadius: 2, justifyContent: 'center' },
  flap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', borderRadius: 2, transformOrigin: 'top', backfaceVisibility: 'hidden' },
  crease: { position: 'absolute', top: 2, alignSelf: 'center' },
  quote: { borderLeftWidth: 2, paddingLeft: 8, marginBottom: 5, opacity: 0.85 },
  quiet: { opacity: 0.8 },
  arrow: { position: 'absolute', left: 14, top: '40%' },
  reacts: { position: 'absolute', bottom: -15, flexDirection: 'row' },
  onLeft: { left: -12 },
  onRight: { right: -12 },
  foot: { alignItems: 'center', gap: 5, marginTop: 4, paddingHorizontal: 4, minHeight: 20 },
  lower: { marginTop: 15 },
  beside: { position: 'absolute', left: -25, bottom: 6 },
  higher: { bottom: 26 },
});
