/**
 * Where the sea runs out onto the page. The edge of the paper is torn, and the
 * torn edge is the foam: it breathes in and out, and leaves the paper damp.
 *
 * At rest it is part of the sea's own drawing (Shoreline), so it costs nothing
 * extra. The moment the page is pulled over the scene, the page takes its edge
 * with it: HeldEdge is the same edge, frozen at that instant, drawn once. That
 * way scrolling never has to redraw the sea, which is what keeps it smooth.
 */
import { ColorShader, Group, ImageShader, Rect, Shader, Skia, useImage } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { View } from 'react-native';
import Animated, { type SharedValue, useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { Drawn } from './Drawn';
import type { Light } from './light';

/** How far the scene reaches under the page, so no gap can ever show. */
export const LIP = 24;
/** The page slides over the scene: the scene follows at this share of the speed. */
export const FOLLOW = 0.42;
export const STRIP = 74;
/** A moving strip reaches this far over its page. Edge to edge, the sea would shine through the seam as a hairline. */
const OVER = 2;

/** The paper that the sea runs out onto. */
export interface Page {
  ground: string;
  fibre: number;
  night: boolean;
}

const SRC = `
uniform shader fibre;
uniform float2 res; uniform float t; uniform float3 paper; uniform float3 foam; uniform float night; uniform float grain;
float hash(float2 p) { p = fract(p * float2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(float2 p) { float2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + float2(1, 0)), f.x), mix(hash(i + float2(0, 1)), hash(i + float2(1, 1)), f.x), f.y); }
float edge(float x, float t) {
  float tide = 6.5 * sin(t * 0.55) + 2.4 * sin(t * 0.91 + 1.3);
  return 25.0 + tide + 7.0 * sin(x * 0.0165 + t * 0.21) + 4.0 * sin(x * 0.041 - t * 0.33 + 1.0) + 3.2 * (noise(float2(x * 0.085, t * 0.16)) - 0.5) * 2.0;
}
half4 main(float2 p) {
  // Ragged like torn cotton paper.
  float tear = (noise(p * 0.55) - 0.5) * 3.4 + (noise(p * float2(1.5, 0.9)) - 0.5) * 1.9;
  float e = edge(p.x, t) + tear; float d = p.y - e;
  if (d < -7.0) return half4(0.0);
  half4 f = fibre.eval(p); float3 sheet = mix(paper, f.rgb / max(f.a, 0.001), f.a * grain);
  // The furthest the water has just been: that much is still damp.
  float wet = max(edge(p.x, t - 0.7), max(edge(p.x, t - 1.5), edge(p.x, t - 2.4))) + 9.0;
  float damp = smoothstep(6.0, -10.0, p.y - wet) ;
  sheet *= mix(1.0, night > 0.5 ? 0.72 : 0.90, damp * 0.85);
  // Foam: thick at the lip, breaking into lace.
  float lace = noise(p * float2(0.17, 0.30) + float2(t * 0.15, -t * 0.35)) * 0.6 + noise(p * float2(0.42, 0.62) + float2(-t * 0.1, 0.0)) * 0.4;
  float band = smoothstep(13.0, 0.5, d) * smoothstep(0.34, 0.62, lace + smoothstep(7.0, 0.0, d) * 0.42);
  float3 c = mix(sheet, foam, clamp(band, 0.0, 1.0) * 0.96);
  // The torn lip has thickness, lit from above.
  c *= 1.0 + 0.05 * smoothstep(2.5, 0.0, d) - (night > 0.5 ? 0.0 : 0.05) * smoothstep(3.0, 7.0, d) * smoothstep(14.0, 7.0, d) * (1.0 - band);
  float a = smoothstep(-0.8, 0.8, d);
  float shade = smoothstep(-7.0, 0.0, d) * (1.0 - a) * 0.24;
  return half4(half3(c * a), a + shade * (1.0 - a));
}`;

function Edge({ width, time, light, page, deep = 0 }: { width: number; time: SharedValue<number>; light: Light; page: Page; deep?: number }) {
  const effect = useMemo(() => Skia.RuntimeEffect.Make(SRC)!, []);
  const fibre = useImage(page.fibre);
  // Worked out here, because animation code runs on its own thread and cannot
  // call ordinary functions.
  const fixed = useMemo(() => ({
    res: [width, STRIP],
    paper: [1, 3, 5].map((i) => parseInt(page.ground.slice(i, i + 2), 16) / 255),
    foam: light.sky2.map((v, i) => Math.min(1, v * 0.34 + [0.66, 0.655, 0.64][i] * (page.night ? 0.62 : 1))),
    night: page.night ? 1 : 0,
    grain: page.night ? 0.8 : 0.48,
  }), [light, page.ground, page.night, width]);
  const u = useDerivedValue(() => ({ ...fixed, t: time.get() }));
  return (
    <Rect x={0} y={0} width={width} height={STRIP + deep}>
      <Shader source={effect} uniforms={u}>
        {fibre ? <ImageShader image={fibre} tx="repeat" ty="repeat" transform={[{ translateY: STRIP }, { scale: 0.5 }]} /> : <ColorShader color={page.ground} />}
      </Shader>
    </Rect>
  );
}

/** The living edge. Goes inside the scene's canvas; `height` is the scene's height. */
export const Shoreline = ({ height, ...p }: { width: number; height: number; time: SharedValue<number>; light: Light; page: Page }) => (
  <Group transform={[{ translateY: height + LIP - STRIP }]}>
    <Edge {...p} deep={70} />
  </Group>
);

/** The edge as it stands, for a sheet of paper that is on its way. Sits above the top of its parent. */
export const StillEdge = ({ width, time, light, page }: { width: number; time: SharedValue<number>; light: Light; page: Page }) => (
  <View style={{ position: 'absolute', left: 0, top: -STRIP, pointerEvents: 'none' }}>
    <Drawn width={width} height={STRIP + OVER}>
      <Edge width={width} time={time} light={light} page={page} deep={OVER} />
    </Drawn>
  </View>
);

/** The edge the page carries while it moves. Lies on top of the page's upper end. */
export function HeldEdge({ width, time, light, page, scroll }: { width: number; time: SharedValue<number>; light: Light; page: Page; scroll: SharedValue<number> }) {
  const held = useSharedValue(0);
  const on = useSharedValue(0);
  useAnimatedReaction(() => scroll.get() > 0.5, (now, was) => {
    if (now === was) return;
    if (now) {
      held.set(time.get());
      // A moment to be drawn first, so the edge from last time never flashes.
      on.set(withDelay(24, withTiming(1, { duration: 50 })));
    } else on.set(withTiming(0, { duration: 260 }));
  });
  const a = useAnimatedStyle(() => ({ opacity: on.get() }));
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: -STRIP, pointerEvents: 'none' }, a]}>
      <Drawn width={width} height={STRIP + OVER}>
        <Edge width={width} time={held} light={light} page={page} deep={OVER} />
      </Drawn>
    </Animated.View>
  );
}
