/** Things made of paper. Each kind of information gets its own object. */
import { Image } from 'expo-image';
import { type ComponentRef, type ReactNode, useMemo, useRef, useState } from 'react';
import { type LayoutChangeEvent, Platform, Pressable, Image as RNImage, type StyleProp, StyleSheet, Text, type TextProps, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';

import { buzz } from '@/feel';
import type { Cast } from '@/scene/FeltOtter';
import { SPRING, TYPE, type TypeKind } from '@/theme';

import { KEEP, type KeepName } from './keep';
import { usePortrait } from './portrait';
import { type CardName, type PaperTheme, rest, usePaper } from './theme';

/* ---------------------------------------------------------------- words */

export function Ink({ kind = 'body', color, soft, faint, center, style, ...p }: TextProps & { kind?: TypeKind; color?: string; soft?: boolean; faint?: boolean; center?: boolean }) {
  const t = usePaper();
  return (
    <Text
      maxFontSizeMultiplier={kind === 'body' || kind === 'hand' ? 1.4 : 1.2}
      {...p}
      style={[TYPE[kind], Platform.OS === 'android' && s.tight, { color: color ?? (faint ? t.faint : soft ? t.soft : t.ink) }, center && s.centerText, style]}
    />
  );
}

/* ---------------------------------------------------------------- paper */

const CARD = require('#/assets/paper/card.png');
const TILE = 256;

/**
 * Fibres and tooth, laid over a colour. On phones one small tile is laid out
 * again and again. (A "repeating" picture there becomes one bitmap as large as
 * the whole page, about 30 MB, and the page stutters when it is drawn.)
 */
export function Fibre({ card, strength = 1 }: { card?: boolean; strength?: number }) {
  const t = usePaper();
  const [box, setBox] = useState({ w: 0, h: 0 });
  const source = card ? CARD : t.fibre;
  const opacity = strength * (card ? 1 : t.night ? 0.8 : 0.48);
  if (Platform.OS === 'web') return <RNImage source={source} resizeMode="repeat" style={[StyleSheet.absoluteFill, s.fibre, { opacity }]} />;
  const across = Math.ceil(box.w / TILE);
  return (
    <View style={[StyleSheet.absoluteFill, s.tiles]} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {Array.from({ length: across * Math.ceil(box.h / TILE) }, (_, i) => (
        <RNImage key={i} source={source} fadeDuration={0} style={[s.tile, { left: (i % across) * TILE, top: Math.floor(i / across) * TILE, opacity }]} />
      ))}
    </View>
  );
}

export const Keep = ({ name, size, style }: { name: KeepName; size: number; style?: object }) => {
  const t = usePaper();
  return <Image source={KEEP[name][t.room]} style={[{ width: size, height: size }, style]} contentFit="contain" cachePolicy="memory" />;
};

/* ------------------------------------------------------- the main button */

/** An old Italian label: corners scooped out, a fine line inside the edge. */
const label = (w: number, h: number, r: number) => `M${r} 0H${w - r}A${r} ${r} 0 0 0 ${w} ${r}V${h - r}A${r} ${r} 0 0 0 ${w - r} ${h}H${r}A${r} ${r} 0 0 0 0 ${h - r}V${r}A${r} ${r} 0 0 0 ${r} 0Z`;

export function Label({ title, onPress, tone = 'cherry', style, small }: { title: string; onPress?: () => void; tone?: 'cherry' | CardName; style?: StyleProp<ViewStyle>; small?: boolean }) {
  const t = usePaper();
  const [box, setBox] = useState({ w: 0, h: 0 });
  const p = useSharedValue(0);
  const c = tone === 'cherry' ? { bg: t.cherry, ink: t.onCherry, line: t.onCherry } : { bg: t[tone].bg, ink: t[tone].ink, line: t[tone].ink };
  const press = useAnimatedStyle(() => ({ transform: [{ translateY: p.get() * 2.5 }, { scale: 1 - p.get() * 0.015 }] }));
  const shadow = useAnimatedStyle(() => ({ opacity: 1 - p.get() * 0.75, transform: [{ translateX: t.lean * 3 * (1 - p.get()) }, { translateY: 4 - p.get() * 2.5 }] }));
  const r = small ? 7 : 9;
  const onLayout = (e: LayoutChangeEvent) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPressIn={() => {
        p.set(withSpring(1, SPRING.squish));
        buzz('light');
      }}
      onPressOut={() => p.set(withSpring(0, SPRING.squish))}
      onPress={onPress}
      style={[s.hug, style]}>
      <View onLayout={onLayout} style={small ? s.labelSmall : s.label}>
        {box.w ? (
          <>
            <Animated.View style={[StyleSheet.absoluteFill, shadow]}>
              <Svg width={box.w} height={box.h}>
                <Path d={label(box.w, box.h, r)} fill={`rgba(${t.shade},${t.night ? 0.6 : 0.28})`} />
              </Svg>
            </Animated.View>
            <Animated.View style={[StyleSheet.absoluteFill, press]}>
              <Svg width={box.w} height={box.h}>
                <Path d={label(box.w, box.h, r)} fill={c.bg} />
                <G x={4.5} y={4.5}>
                  <Path d={label(box.w - 9, box.h - 9, r - 1)} fill="none" stroke={c.line} strokeOpacity={0.62} strokeWidth={1} />
                </G>
              </Svg>
              <View style={[StyleSheet.absoluteFill, s.labelFibre]}>
                <Fibre card strength={0.75} />
              </View>
            </Animated.View>
          </>
        ) : null}
        <Animated.View style={press}>
          <Ink kind={small ? 'h3' : 'button'} color={c.ink} numberOfLines={1}>
            {title}
          </Ink>
        </Animated.View>
      </View>
    </Pressable>
  );
}

/** A quiet action: just words, underlined with a running stitch. */
export function Stitched({ title, onPress, color, style }: { title: string; onPress?: () => void; color?: string; style?: StyleProp<ViewStyle> }) {
  const t = usePaper();
  const [w, setW] = useState(0);
  const c = color ?? t.cherry;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} onPressIn={() => buzz('tick')} hitSlop={12} style={({ pressed }) => [s.hug, pressed && s.dim, style]}>
      {/* As wide as the words, not as the old seam: other words may be shorter. */}
      <View style={s.hug} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        <Ink kind="bold" center color={t.night && !color ? '#F08A98' : c}>
          {title}
        </Ink>
      </View>
      <Svg width={w} height={4} style={s.stitch}>
        <Path d={`M1 2H${Math.max(1, w - 1)}`} stroke={t.thread} strokeWidth={1.8} strokeDasharray="6 4.4" strokeLinecap="round" />
      </Svg>
    </Pressable>
  );
}

/** A line of sewing thread. */
export function Thread({ width, color, style }: { width: number; color?: string; style?: StyleProp<ViewStyle> }) {
  const t = usePaper();
  return (
    <Svg width={width} height={6} style={style as never}>
      <Path d={`M3 3.9H${width - 3}`} stroke={`rgba(${t.shade},0.22)`} strokeWidth={1.9} strokeDasharray="9 6" strokeLinecap="round" />
      <Path d={`M3 3H${width - 3}`} stroke={color ?? t.thread} strokeWidth={1.9} strokeDasharray="9 6" strokeLinecap="round" />
    </Svg>
  );
}

/* -------------------------------------------------------- postage stamps */

function perforated(w: number, h: number, r = 2.7, gap = 7.6) {
  const nx = Math.round(w / gap);
  const ny = Math.round(h / gap);
  const [sx, sy] = [w / nx, h / ny];
  let d = `M0 0`;
  for (let i = 0; i < nx; i++) d += `H${(i + 0.5) * sx - r}a${r} ${r} 0 0 0 ${2 * r} 0`;
  d += `H${w}`;
  for (let i = 0; i < ny; i++) d += `V${(i + 0.5) * sy - r}a${r} ${r} 0 0 0 0 ${2 * r}`;
  d += `V${h}`;
  for (let i = nx - 1; i >= 0; i--) d += `H${(i + 0.5) * sx + r}a${r} ${r} 0 0 0 ${-2 * r} 0`;
  d += 'H0';
  for (let i = ny - 1; i >= 0; i--) d += `V${(i + 0.5) * sy + r}a${r} ${r} 0 0 0 0 ${-2 * r}`;
  return `${d}Z`;
}

/** The paper of a postage stamp, with its teeth. */
export function Teeth({ w, h, color, gap = 6.4, r = 2.1 }: { w: number; h: number; color?: string; gap?: number; r?: number }) {
  const t = usePaper();
  const d = useMemo(() => perforated(w, h, r, gap), [gap, h, r, w]);
  return (
    <Svg width={w + 8} height={h + 8} style={s.abs as never}>
      <G x={t.lean * 1.4} y={2.2}>
        <Path d={d} fill={`rgba(${t.shade},${t.night ? 0.45 : 0.2})`} />
      </G>
      <Path d={d} fill={color ?? (t.night ? '#EFE1CB' : '#FFFBF2')} />
    </Svg>
  );
}

/** Somebody's face, today's feeling and when they said so. */
export function Stamp({ cast, mood, when, width = 112, tone = 'marina', tilt = 0, onPress, label: say }: { cast: Cast; mood: string; when?: string; width?: number; tone?: CardName; tilt?: number; onPress?: () => void; label: string }) {
  const t = usePaper();
  const h = width * 1.26;
  const face = usePortrait(cast, width);
  const d = useMemo(() => perforated(width, h), [h, width]);
  const c = t[tone];
  const m = 7;
  const k = width / 112;
  return (
    <Press onPress={onPress} label={say} tilt={tilt} style={{ width, height: h }}>
      <Svg width={width + 12} height={h + 14} style={s.abs as never}>
        <G x={t.lean * 3.4} y={5}>
          <Path d={d} fill={`rgba(${t.shade},${t.night ? 0.55 : 0.13})`} />
        </G>
        <G x={t.lean * 1.2} y={1.8}>
          <Path d={d} fill={`rgba(${t.shade},${t.night ? 0.4 : 0.26})`} />
        </G>
        <Path d={d} fill={t.night ? '#EFE1CB' : '#FFFBF2'} />
      </Svg>
      <View style={[s.stampIn, { left: m, top: m, right: m, bottom: m, backgroundColor: c.bg }]}>
        {/* Engraved rays behind the portrait, like the old Italian issues. */}
        <Svg width={width - m * 2} height={h - m * 2} style={s.abs as never}>
          <G x={(width - m * 2) / 2} y={(h - m * 2) * 0.52}>
            {Array.from({ length: 24 }, (_, i) => (
              <Path key={i} d={`M0 0L${200 * Math.cos((i * Math.PI) / 12)} ${200 * Math.sin((i * Math.PI) / 12)}`} stroke={c.ink} strokeOpacity={0.1} strokeWidth={5} />
            ))}
          </G>
        </Svg>
        {face ? <Image source={{ uri: face }} style={{ position: 'absolute', left: -4 * k, right: -4 * k, bottom: 15 * k, height: (width - m * 2 + 8 * k) }} contentFit="contain" /> : null}
        <View style={[s.stampFoot, { backgroundColor: c.bg, borderTopColor: c.ink, height: 23 * k }]}>
          <Ink kind="label" color={c.ink} numberOfLines={1} style={{ fontSize: 13 * Math.max(0.9, k), lineHeight: 17 * Math.max(0.9, k) }}>
            {mood}
          </Ink>
        </View>
      </View>
      <View style={[StyleSheet.absoluteFill, s.stampFibre]}>
        <Fibre card strength={0.8} />
      </View>
      {when ? <Postmark text={when} size={62 * k} style={{ right: -24 * k, top: -19 * k }} /> : null}
    </Press>
  );
}

/** The date goes on in a hurry, a little crooked. */
export function Postmark({ text, size, style }: { text: string; size: number; style?: StyleProp<ViewStyle> }) {
  const t = usePaper();
  const c = t.night ? '#F3C9B8' : '#4A2A2E';
  return (
    <View style={[s.postmark, style]}>
      <Svg width={size * 1.7} height={size} viewBox="0 0 102 60">
        <G opacity={t.night ? 0.62 : 0.5}>
          <Circle cx={72} cy={30} r={27} stroke={c} strokeWidth={2} fill="none" />
          <Circle cx={72} cy={30} r={19.5} stroke={c} strokeWidth={1.1} fill="none" />
          {[16, 25, 34, 43].map((y) => (
            <Path key={y} d={`M4 ${y}q5 -4.6 10 0t10 0t10 0t9 0`} stroke={c} strokeWidth={1.7} fill="none" strokeLinecap="round" />
          ))}
          <SvgText x={72} y={33.6} textAnchor="middle" fontFamily="SansBlack" fontSize={text.length > 6 ? 8.6 : 10.5} fill={c}>
            {text}
          </SvgText>
        </G>
      </Svg>
    </View>
  );
}

/* --------------------------------------------------------------- tickets */

export function Ticket({ big, unit, title, sub, tone, onPress, width = 248 }: { big: string; unit: string; title: string; sub: string; tone: CardName; onPress?: () => void; width?: number }) {
  const t = usePaper();
  const c = t[tone];
  const h = 92;
  const cut = 74;
  const r = 8;
  const d = `M4 0H${cut - r}A${r} ${r} 0 0 0 ${cut + r} 0H${width - 4}Q${width} 0 ${width} 4V${h - 4}Q${width} ${h} ${width - 4} ${h}H${cut + r}A${r} ${r} 0 0 0 ${cut - r} ${h}H4Q0 ${h} 0 ${h - 4}V4Q0 0 4 0Z`;
  return (
    <Press onPress={onPress} label={`${title}, ${big} ${unit}, ${sub}`} style={{ width, height: h }}>
      <Svg width={width + 12} height={h + 14} style={s.abs as never}>
        <G x={t.lean * 3} y={4}>
          <Path d={d} fill={`rgba(${t.shade},${t.night ? 0.5 : 0.18})`} />
        </G>
        <Path d={d} fill={c.bg} />
        <Path d={`M${cut} ${r + 5}V${h - r - 3}`} stroke={c.ink} strokeOpacity={0.45} strokeWidth={1.6} strokeDasharray="0.1 5" strokeLinecap="round" />
        <Path d={`M${cut + 13} 7H${width - 8}V${h - 7}H${cut + 13}Z`} fill="none" stroke={c.ink} strokeOpacity={0.25} strokeWidth={1} />
      </Svg>
      <View style={[StyleSheet.absoluteFill, s.clip]}>
        <Fibre card strength={0.8} />
      </View>
      <View style={[s.stub, { width: cut }]}>
        <Ink kind="big" color={c.ink} style={{ fontSize: big.length > 2 ? 27 : 35, lineHeight: 38 }}>
          {big}
        </Ink>
        <Ink kind="tiny" color={c.ink} style={s.up}>
          {unit}
        </Ink>
      </View>
      <View style={[s.ticketBody, { left: cut + 22, right: 16 }]}>
        <Ink kind="h3" color={c.ink} numberOfLines={2}>
          {title}
        </Ink>
        <Ink kind="small" color={c.ink} style={s.dimText} numberOfLines={1}>
          {sub}
        </Ink>
      </View>
    </Press>
  );
}

/* ---------------------------------------------------------------- photos */

export function Tape({ width = 84, tilt = -4, style, tone = 'butter' }: { width?: number; tilt?: number; style?: StyleProp<ViewStyle>; tone?: CardName }) {
  const t = usePaper();
  const h = 25;
  // Torn, not cut: both ends are a little ragged.
  const d = `M2 0H${width - 3}l2.4 3l-2.6 3.4l2.8 3.6l-2.4 3.4l2.2 3.8l-2.6 3.4l2 4.4H2l-1.8 -3.6l2.4 -3.4l-2.6 -3.6l2.4 -3.8l-2.2 -3.4l2.2 -3.4Z`;
  return (
    <View style={[s.tape, { width, height: h, transform: [{ rotate: `${tilt}deg` }] }, style]}>
      <Svg width={width} height={h}>
        <Path d={d} fill={t[tone].bg} fillOpacity={0.78} />
        {Array.from({ length: Math.ceil(width / 11) }, (_, i) => (
          <Path key={i} d={`M${i * 11 + 5} 0.5V${h - 0.5}`} stroke="#FFFFFF" strokeOpacity={0.3} strokeWidth={4} />
        ))}
      </Svg>
    </View>
  );
}

export interface PrintProps {
  /** Without one it is an empty print, and develops as soon as there is something to see. */
  source?: number | { uri: string };
  caption?: string;
  width: number;
  tilt?: number;
  tape?: boolean;
  ratio?: number;
  loved?: boolean;
  /** Gets the place it lies in, so it can be picked up from there. */
  onPress?: (from: { x: number; y: number; w: number; h: number }) => void;
  /** Somebody is holding it: leave its place empty. */
  away?: boolean;
}
export function Print({ source, caption, width, tilt = 0, onPress, tape = true, ratio = 1, loved, away }: PrintProps) {
  const t = usePaper();
  const m = width * 0.055;
  const place = useRef<ComponentRef<typeof View>>(null);
  return (
    <View ref={place} collapsable={false}>
      <View style={{ opacity: away ? 0 : 1 }}>
        <Press onPress={onPress && (() => place.current?.measureInWindow((x, y, w, h) => onPress({ x, y, w, h })))} label={caption ? `Photo: ${caption}` : 'Photo'} tilt={tilt} style={[{ width, backgroundColor: t.photo, padding: m, paddingBottom: caption ? 6 : m * 2.6 }, rest(t, 2), s.print]}>
          <Image source={source} style={[{ width: width - m * 2, height: (width - m * 2) / ratio }, s.photo]} contentFit="cover" transition={300} />
          {caption ? (
            <Ink kind="handSmall" color="#3A2422" center numberOfLines={1} style={s.caption}>
              {caption}
            </Ink>
          ) : null}
          {loved ? <Keep name="heart" size={width * 0.24} style={s.loved} /> : null}
        </Press>
      </View>
      {tape ? <Tape style={{ position: 'absolute', top: -13, left: width / 2 - 44 }} tilt={tilt - 1} /> : null}
    </View>
  );
}

/* ----------------------------------------------------------- how it moves */

/** Picking something up off the table: it lifts and straightens a little. */
export function Press({ children, onPress, onLongPress, style, tilt = 0, label: say }: { children: ReactNode; onPress?: () => void; onLongPress?: () => void; style?: StyleProp<ViewStyle>; tilt?: number; label: string }) {
  const p = useSharedValue(0);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: -4 * p.get() }, { rotate: `${tilt * (1 - 0.6 * p.get())}deg` }, { scale: 1 + 0.02 * p.get() }] }));
  if (!onPress && !onLongPress) return <Animated.View style={[style, a]}>{children}</Animated.View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={say}
      onPressIn={() => {
        p.set(withSpring(1, SPRING.squish));
        buzz('light');
      }}
      onPressOut={() => p.set(withSpring(0, SPRING.bouncy))}
      onPress={onPress}
      onLongPress={onLongPress}>
      <Animated.View style={[style, a]}>{children}</Animated.View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  tight: { includeFontPadding: false },
  centerText: { textAlign: 'center' },
  fibre: { width: '100%', height: '100%', pointerEvents: 'none' },
  tiles: { overflow: 'hidden', pointerEvents: 'none' },
  tile: { position: 'absolute', width: TILE, height: TILE },
  hug: { alignSelf: 'flex-start' },
  dim: { opacity: 0.55 },
  abs: { position: 'absolute', left: 0, top: 0 },
  clip: { overflow: 'hidden', borderRadius: 4, pointerEvents: 'none' },
  label: { height: 50, paddingHorizontal: 30, alignItems: 'center', justifyContent: 'center' },
  labelSmall: { height: 42, paddingHorizontal: 22, alignItems: 'center', justifyContent: 'center' },
  labelFibre: { margin: 1, borderRadius: 8, overflow: 'hidden', pointerEvents: 'none' },
  stitch: { marginTop: 1 },
  stampIn: { position: 'absolute', overflow: 'hidden' },
  stampFoot: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stampFibre: { margin: 3, overflow: 'hidden', pointerEvents: 'none' },
  postmark: { position: 'absolute', transform: [{ rotate: '-13deg' }], pointerEvents: 'none' },
  stub: { position: 'absolute', left: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  ticketBody: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center', gap: 2 },
  up: { textTransform: 'uppercase', letterSpacing: 0.7 },
  dimText: { opacity: 0.8 },
  tape: { alignSelf: 'center' },
  print: { borderRadius: 2 },
  photo: { borderRadius: 1 },
  caption: { marginTop: 5 },
  loved: { position: 'absolute', right: '-6%', bottom: '-3%', transform: [{ rotate: '12deg' }] },
});

export type { CardName, PaperTheme };
export { rest, usePaper };
