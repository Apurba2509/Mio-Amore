/**
 * Marbled paper that belongs to one couple and nobody else.
 *
 * It is made the way it has been made in Florence since the 1600s: inks are
 * dropped on water, each new drop pushes the others aside, then the surface is
 * raked with combs and lifted off with a sheet of paper. The maths is exact
 * (after Aubrey Jaffer, "Mathematical Marbling"): to know the colour of a
 * point, every stroke is undone, last one first, until it lands in a drop.
 *
 * The couple's id decides where the drops fall and how the combs move. The
 * inks are the two colours the two people wear.
 */
import { Fill, ImageShader, Shader, Skia, useImage } from '@shopify/react-native-skia';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { PixelRatio, StyleSheet, View } from 'react-native';
import Animated, { FadeOut, type SharedValue, useDerivedValue, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { Dye } from '@/data/look';
import { Drawn } from '@/scene/Drawn';
import { DROPS, recipe } from './recipe';
import { usePaper } from './theme';

const SRC = `
uniform shader fibre;
uniform float2 res; uniform float k; uniform float made; uniform float night; uniform float grain;
uniform float4 drops[${DROPS}];
uniform float3 inks[6];
uniform float4 rake; uniform float4 comb; uniform float4 wave; uniform float4 stirA; uniform float4 stirB;
uniform float4 finger;
float hash(float2 p) { p = fract(p * float2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(float2 p) { float2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + float2(1, 0)), f.x), mix(hash(i + float2(0, 1)), hash(i + float2(1, 1)), f.x), f.y); }
// A comb drawn through the ink: strongest at each tine, dying away between them.
float2 undoComb(float2 p, float2 dir, float gap, float pull, float soft, float off) {
  float d = dot(p, float2(-dir.y, dir.x)) + off;
  d = gap * 0.5 - abs(mod(d, gap) - gap * 0.5);
  return p - dir * pull * pow(0.5, d / soft);
}
// A stick stirred round in a circle.
float2 undoStir(float2 p, float4 s, float much) {
  float2 v = p - s.xy; float l = max(length(v), 0.001);
  float a = -much * s.w * pow(0.5, abs(l - s.z) / 0.16) / l; float c = cos(a), n = sin(a);
  return s.xy + float2(v.x * c - v.y * n, v.x * n + v.y * c);
}
float3 lift(float2 q) {
  float2 p = (q - res * 0.5) / k;
  float late = smoothstep(0.52, 1.0, made); float mid = smoothstep(0.40, 0.78, made); float early = smoothstep(0.30, 0.60, made);
  if (finger.w != 0.0) { float2 v = p - finger.xy; float l = max(length(v), 0.001); float a = -finger.w * exp(-l * l * finger.z); float c = cos(a), n = sin(a); p = finger.xy + float2(v.x * c - v.y * n, v.x * n + v.y * c); }
  p.y -= late * wave.x * sin(p.x * wave.y + wave.z);
  p = undoComb(p, float2(0.0, 1.0), comb.x, late * comb.y, comb.z, comb.w);
  p = undoComb(p, float2(-1.0, 0.0), rake.x, mid * rake.y, rake.z, rake.w + rake.x * 0.5);
  p = undoComb(p, float2(1.0, 0.0), rake.x, early * rake.y, rake.z, rake.w);
  p = undoStir(p, stirA, early); p = undoStir(p, stirB, early);
  float ink = 0.0; float rim = 1.0; float open = 1.0; float depth = 0.0;
  for (int i = ${DROPS - 1}; i >= 0; i--) {
    float4 d = drops[i]; float turn = float(i) / ${DROPS}.0 * 0.40;
    float r = d.z * smoothstep(turn, turn + 0.16, made);
    float2 v = p - d.xy; float l = length(v);
    if (open > 0.5 && r > 0.0005) {
      if (l < r) { ink = d.w; rim = r - l; depth = l / r; open = 0.0; }
      else p = d.xy + v * sqrt(max(0.0, 1.0 - r * r / (l * l)));
    }
  }
  float3 c = inks[0];
  for (int i = 0; i < 6; i++) { if (abs(ink - float(i)) < 0.5) c = inks[i]; }
  // Ink pools a little at the rim of a drop, and a hair of bare paper shows between two inks.
  if (ink > 0.5) c = mix(c * 1.06, c * 0.84, smoothstep(0.30, 1.0, depth));
  return mix(inks[0], c, open > 0.5 ? 1.0 : 0.30 + 0.70 * smoothstep(0.0, 0.007, rim));
}
half4 main(float2 q) {
  // Once the ink rests it is looked at four times, so every line is clean.
  float3 c = made < 0.999 || finger.w != 0.0 ? lift(q) : (lift(q + float2(-0.14, -0.34) * grain) + lift(q + float2(0.34, -0.14) * grain) + lift(q + float2(0.14, 0.34) * grain) + lift(q + float2(-0.34, 0.14) * grain)) * 0.25;
  // Pigment is ground stone: it settles in grains.
  float g = noise(q * 0.9) * 0.55 + noise(q * 0.31 + 9.0) * 0.45; c *= 0.94 + 0.12 * g;
  half4 f = fibre.eval(q); c = mix(c, c * (0.62 + 0.62 * dot(f.rgb, half3(0.333))), 0.45 * f.a);
  c *= mix(1.0, 0.80, night);
  return half4(half3(clamp(c, 0.0, 1.0)), 1.0);
}`;

/** Paper without a drop on it, as the recipe above paints it. By night the lamp is lower. */
export const SHEET = '#F6EDDC';
const NIGHT_SHEET = '#C5BEB0';

export const Marble = memo(function Marble({ width, height, seed, mine, theirs, made, finger, scale = 100, density = 2, fades, onReady }: {
  width: number;
  height: number;
  /** The couple's id. */
  seed: string;
  mine: Dye;
  theirs: Dye;
  /** 0 clear water, 0.4 all the ink is in, 1 combed and done. */
  made?: SharedValue<number>;
  /** A fingertip stirring the ink: x, y (from the middle, in units of `scale`), how tight, how far round. */
  finger?: SharedValue<number[]>;
  scale?: number;
  /** Less for a whole screen of it: ink on water has no hard edges. */
  density?: number;
  /** It will be faded or enlarged as a whole. That takes another kind of canvas on Android, a little slower. */
  fades?: boolean;
  /** Called once, when the first picture is on the glass. */
  onReady?: () => void;
}) {
  const t = usePaper();
  const effect = useMemo(() => Skia.RuntimeEffect.Make(SRC)!, []);
  const fibre = useImage(require('#/assets/paper/card.png'));
  const fixed = useMemo(() => ({ ...recipe(seed, mine, theirs, height > width * 1.3), res: [width, height], k: scale, night: t.night ? 1 : 0, grain: 1 / Math.min(density, PixelRatio.get()) }), [density, height, mine, scale, seed, t.night, theirs, width]);
  const u = useDerivedValue(() => ({ ...fixed, made: made ? made.get() : 1, finger: finger ? finger.get() : [0, 0, 0, 0] }));
  // The first picture takes a moment, on some phones a long one: the recipe has to be
  // learned. Until then a canvas is a black hole, so a blank sheet lies on top of it.
  const [painted, setPainted] = useState(false);
  const frames = useSharedValue(0);
  const seen = useCallback(() => {
    setPainted(true);
    onReady?.();
  }, [onReady]);
  // Learning happens between two of these, so a few of them later it is over.
  const count = useFrameCallback(() => {
    'worklet';
    frames.set(frames.get() + 1);
    if (frames.get() === 5) scheduleOnRN(seen);
  }, false);
  const drawn = !!fibre;
  useEffect(() => {
    count.setActive(drawn && !painted);
    return () => count.setActive(false);
  }, [count, drawn, painted]);
  return (
    <View style={{ width, height }}>
      <Drawn opaque={!fades} width={width} height={height} density={density}>
        {fibre ? (
          <Fill>
            <Shader source={effect} uniforms={u}>
              <ImageShader image={fibre} tx="repeat" ty="repeat" transform={[{ scale: 0.5 }]} />
            </Shader>
          </Fill>
        ) : null}
      </Drawn>
      {painted ? null : <Animated.View exiting={FadeOut.duration(200)} style={[StyleSheet.absoluteFill, { backgroundColor: t.night ? NIGHT_SHEET : SHEET }]} />}
    </View>
  );
});
