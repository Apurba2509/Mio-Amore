/**
 * The bay, alive. Everything here is one Skia drawing, back to front:
 * sky, moon, clouds, far hills, Ferris wheel, the village you have built, the
 * sea that reflects it, boats, and the two of you.
 *
 * Tilt the phone and the layers slide past each other, like a set seen through
 * a shop window.
 */
import {
  BlendMode, Circle, createPicture, Fill, Group, Image as SkiaImage, ImageShader, PaintStyle, Path, processUniforms, RadialGradient, Shader, type SkCanvas, Skia, type SkImage, type SkPath, type Transforms3d, vec,
} from '@shopify/react-native-skia';
import { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import { type SharedValue, useDerivedValue, useSharedValue } from 'react-native-reanimated';

import { Drawn, SHARP } from './Drawn';
import { type Cast, FeltOtter, OTTER_H, OTTER_W } from './FeltOtter';
import { FireInTheSky, FireLight, FireOnTheWater, type Rocket } from './Fireworks';
import { ARRIVALS, FAR, festoon, LAND, LANTERN, type Piece, POLES, STAGE } from './harbour';
import { type Pictures, usePictures } from './images';
import { type Light, type RGB } from './light';
import { SKY, WATER } from './shaders';
import { LIP, type Page, Shoreline } from './Shoreline';
import { lamps, relit, Sprite } from './Sprite';
import { type SpriteName, SPRITES } from './sprites';
import { useTexture } from './texture';

export const WATER_AT = 0.6;
const CABINS = ['cabin_red', 'cabin_gold', 'cabin_blue', 'cabin_sage'] as const;
const WHEEL = { x: 236, y: 92, s: 0.82 };

export interface WorldProps {
  width: number;
  height: number;
  level: number;
  light: Light;
  time: SharedValue<number>;
  tilt: SharedValue<{ x: number; y: number }>;
  me: Cast;
  /** Leave out while the seat is still empty. */
  them?: Cast;
  /** Distance between the pair, in otter widths, from side by side (0) outward. */
  gap: SharedValue<number>;
  reachMe: SharedValue<number>;
  reachThem: SharedValue<number>;
  hopMe: SharedValue<number>;
  hopThem: SharedValue<number>;
  /** Up to four rings on the water: x, y, when it started, strength. */
  pokes: SharedValue<number[]>;
  /** Only on days with something to celebrate. */
  rockets?: SharedValue<Rocket[]>;
  /** The paper the sea runs out onto. */
  page?: Page;
  /** Called once, when everything is painted. */
  onReady?: () => void;
}

const needed = (level: number, me: Cast, them?: Cast): SpriteName[] => {
  const here = ARRIVALS.slice(0, level);
  const has = (id: string) => here.some((a) => a.id === id);
  return [
    ...here.flatMap((a) => a.pieces.map((p) => p.sprite)),
    ...LAND.map((l) => l.piece.sprite), FAR.sprite, 'pole', 'cloud1', 'cloud2', 'cloud3', 'moon', 'sun', 'keep_heart',
    ...(has('ferris') ? (['wheel', 'wheelstand', ...CABINS] as const) : []),
    ...(them ? [] : (['ring'] as const)),
    ...[me, ...(them ? [them] : [])].flatMap((c) => FeltOtter.needs(c)),
  ];
};

/** Pixels of a sprite to pixels of the stage. */
const fit = (p: Piece, k: number) => ((p.s ?? 1) * 40 * k) / SPRITES[p.sprite].unit;

function paintPiece(canvas: SkCanvas, p: Piece, light: Light, get: Pictures, k: number) {
  const image = get(p.sprite);
  if (!image) return;
  const sp = SPRITES[p.sprite];
  const f = fit(p, k);
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  const e = relit();
  paint.setShader(e.makeShaderWithChildren(processUniforms(e, lamps(light, p.sprite, { flip: p.flip, haze: p.haze }) as never), [image.makeShaderOptions(3, 3, 1, 0)]));
  canvas.save();
  canvas.translate(p.x * k, (p.y - STAGE.top) * k);
  canvas.scale(p.flip ? -f : f, f);
  canvas.translate(sp.x - sp.gx, sp.y - sp.gy);
  canvas.drawRect(Skia.XYWHRect(0, 0, sp.w, sp.h), paint);
  canvas.restore();
}

function paintHalo(canvas: SkCanvas, [x, y, r]: [number, number, number], light: Light, k: number, strength = 1) {
  if (light.glow < 0.05) return;
  const paint = Skia.Paint();
  paint.setBlendMode(BlendMode.Plus);
  const a = 0.34 * light.glow * strength;
  paint.setShader(Skia.Shader.MakeRadialGradient(vec(x * k, (y - STAGE.top) * k), r * k, [Skia.Color(`rgba(255,176,84,${a})`), Skia.Color(`rgba(255,150,60,${a * 0.35})`), Skia.Color('rgba(255,140,50,0)')], [0, 0.45, 1], 0));
  canvas.drawCircle(x * k, (y - STAGE.top) * k, r * k, paint);
}

/** The village as one picture, painted again only when the light or the village changes. */
function useShore(level: number, light: Light, get: Pictures, ready: boolean, width: number) {
  const k = width / STAGE.w;
  const h = (STAGE.water - STAGE.top) * k;
  const size = useMemo(() => ({ width: Math.round(width * SHARP), height: Math.round(h * SHARP) }), [h, width]);
  const picture = useMemo(() => {
    if (!ready || !width) return null;
    return createPicture((canvas) => {
      canvas.scale(SHARP, SHARP);
      const here = ARRIVALS.slice(0, level);
      const all = [...LAND.map((l) => ({ z: l.z as number, pieces: [l.piece], halo: undefined as [number, number, number][] | undefined })), ...here.filter((a) => a.z !== 'live').map((a) => ({ z: a.z as number, pieces: a.pieces, halo: a.halo }))].sort((a, b) => a.z - b.z);
      for (const a of all) {
        a.pieces.forEach((p) => paintPiece(canvas, p, light, get, k));
        a.halo?.forEach((c) => paintHalo(canvas, c, light, k));
      }
      paintHalo(canvas, LANTERN, light, k, 1.5);
      if (here.some((a) => a.id === 'lights')) paintLights(canvas, (id) => here.some((a) => a.id === id), light, k);
    });
  }, [get, k, level, light, ready, width]);
  return { texture: useTexture(picture, size), h };
}

/** A sprite that stands somewhere on the stage and may move. */
function Prop({ piece, get, light, k, waterY, move, mirror }: { piece: Piece; get: Pictures; light: Light; k: number; waterY: number; move?: SharedValue<Transforms3d>; mirror?: boolean }) {
  const sp = SPRITES[piece.sprite];
  const f = fit(piece, k);
  const still = useMemo(() => [{ translateX: piece.x * k }, { translateY: waterY + (piece.y - STAGE.water) * k }] as Transforms3d, [k, piece.x, piece.y, waterY]);
  const inner = [{ scaleX: piece.flip ? -f : f }, { scaleY: mirror ? -f * 0.62 : f }, { translateX: -sp.gx }, { translateY: -sp.gy }] as Transforms3d;
  return (
    <Group transform={still} opacity={mirror ? 0.26 : 1}>
      <Group transform={move}>
        <Group transform={inner}>
          <Sprite name={piece.sprite} image={get(piece.sprite)} light={light} haze={piece.haze} flip={piece.flip} />
        </Group>
      </Group>
    </Group>
  );
}

function Cloud({ name, time, tilt, width, y, scale, speed, start, get, light }: { name: SpriteName; time: SharedValue<number>; tilt: SharedValue<{ x: number; y: number }>; width: number; y: number; scale: number; speed: number; start: number; get: Pictures; light: Light }) {
  const sp = SPRITES[name];
  const w = sp.w * scale;
  const move = useDerivedValue(() => [{ translateX: ((start * width + time.get() * speed) % (width + w * 1.6)) - w * 1.3 + tilt.get().x * 5 }, { translateY: y + tilt.get().y * 3 }, { scale }] as Transforms3d);
  // Wool is white; a low sun paints it from underneath.
  const lit = useMemo(() => ({ ...light, back: light.back.map((v) => v * (0.7 + light.warm)) as RGB, amb: light.amb.map((v) => v * 1.12) as RGB }), [light]);
  return (
    <Group transform={move}>
      <Group transform={[{ translateX: -sp.x }, { translateY: -sp.y }]}>
        <Sprite name={name} image={get(name)} light={lit} haze={0.16} opacity={0.94} />
      </Group>
    </Group>
  );
}

function Wheel({ time, get, light, k, waterY }: { time: SharedValue<number>; get: Pictures; light: Light; k: number; waterY: number }) {
  const sp = SPRITES.wheel;
  const f = (WHEEL.s * 40 * k) / sp.unit;
  const at = [{ translateX: WHEEL.x * k }, { translateY: waterY + (WHEEL.y - STAGE.water) * k }] as Transforms3d;
  const turn = useDerivedValue(() => [{ rotate: time.get() * 0.13 }] as Transforms3d);
  return (
    <Group transform={at}>
      <Prop piece={{ sprite: 'wheelstand', x: 0, y: STAGE.water + 1.1 * 40 * WHEEL.s, s: WHEEL.s, haze: 0.12 }} get={get} light={light} k={k} waterY={0} />
      <Group transform={turn}>
        <Group transform={[{ scale: f }, { translateX: -sp.fw / 2 }, { translateY: -sp.fh / 2 }]}>
          <Sprite name="wheel" image={get('wheel')} light={light} haze={0.12} />
        </Group>
      </Group>
      {Array.from({ length: 8 }, (_, i) => (
        <Cabin key={i} i={i} time={time} get={get} light={light} r={0.92 * 40 * WHEEL.s * k} f={(WHEEL.s * 40 * k) / SPRITES.cabin_red.unit} />
      ))}
    </Group>
  );
}
function Cabin({ i, time, get, light, r, f }: { i: number; time: SharedValue<number>; get: Pictures; light: Light; r: number; f: number }) {
  const name = CABINS[i % 4];
  const sp = SPRITES[name];
  const move = useDerivedValue(() => {
    const a = time.get() * 0.13 + (i * Math.PI) / 4;
    return [{ translateX: Math.cos(a) * r }, { translateY: Math.sin(a) * r }, { rotate: Math.sin(time.get() * 1.3 + i) * 0.05 }, { scale: f }, { translateX: -sp.gx }, { translateY: -sp.gy + 0.43 * sp.unit }] as Transforms3d;
  });
  return (
    <Group transform={move}>
      <Sprite name={name} image={get(name)} light={light} haze={0.10} />
    </Group>
  );
}

/** One wire from hook to hook, hanging under its own weight, and the places of its bulbs. */
function strung(has: (id: string) => boolean) {
  const hooks = festoon(has);
  let wire = `M${hooks[0].join(' ')}`;
  const bulbs: [number, number][] = [];
  for (let i = 1; i < hooks.length; i++) {
    const [[x1, y1], [x2, y2]] = [hooks[i - 1], hooks[i]];
    const span = Math.hypot(x2 - x1, y2 - y1);
    const [mx, my] = [(x1 + x2) / 2, (y1 + y2) / 2 + span * 0.17];
    wire += `Q${mx} ${my} ${x2} ${y2}`;
    const n = Math.round(span / 10.6);
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n;
      bulbs.push([(1 - t) ** 2 * x1 + 2 * (1 - t) * t * mx + t * t * x2, (1 - t) ** 2 * y1 + 2 * (1 - t) * t * my + t * t * y2 + 2.4]);
    }
  }
  return { hooks, wire, bulbs };
}

/** The lights belong to the village picture, so they are fixed to it and shine in the water too. */
function paintLights(canvas: SkCanvas, has: (id: string) => boolean, light: Light, k: number) {
  const { hooks, wire, bulbs } = strung(has);
  const on = 0.15 + 0.85 * light.glow;
  canvas.save();
  canvas.scale(k, k);
  canvas.translate(0, -STAGE.top);
  const p = Skia.Paint();
  p.setAntiAlias(true);
  p.setStyle(PaintStyle.Stroke);
  p.setStrokeWidth(0.95);
  p.setColor(Skia.Color('rgba(48,34,32,0.86)'));
  canvas.drawPath(Skia.Path.MakeFromSVGString(wire)!, p);
  p.setStyle(PaintStyle.Fill);
  hooks.forEach(([x, y]) => canvas.drawCircle(x, y, 1.35, p));
  bulbs.forEach(([x, y]) => canvas.drawRect(Skia.XYWHRect(x - 0.8, y - 2.7, 1.6, 1.6), p));
  for (const [x, y] of bulbs) {
    if (light.glow > 0.05) {
      const g = Skia.Paint();
      g.setBlendMode(BlendMode.Plus);
      g.setShader(Skia.Shader.MakeRadialGradient(vec(x, y), 11, [Skia.Color(`rgba(255,190,98,${0.46 * light.glow})`), Skia.Color(`rgba(255,150,60,${0.12 * light.glow})`), Skia.Color('rgba(255,140,50,0)')], [0, 0.5, 1], 0));
      canvas.drawCircle(x, y, 11, g);
    }
    p.setColor(Skia.Color(`rgb(255,${Math.round(214 + 26 * on)},${Math.round(150 + 40 * on)})`));
    canvas.drawCircle(x, y, 2, p);
  }
  canvas.restore();
}

/** Bulbs never burn quite evenly. Three groups, each breathing at its own pace. */
function Twinkle({ time, light, k, has }: { time: SharedValue<number>; light: Light; k: number; has: (id: string) => boolean }) {
  const groups = useMemo(() => {
    const { bulbs } = strung(has);
    const r = 2.6 * k;
    const dot = ([x, y]: [number, number]) => `M${x * k - r} ${(y - STAGE.top) * k}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
    return [0, 1, 2].map((g) => Skia.Path.MakeFromSVGString(bulbs.filter((_, i) => (i * 2) % 3 === g).map(dot).join(''))!);
  }, [has, k]);
  if (light.glow < 0.1) return null;
  return (
    <Group blendMode="plus">
      {groups.map((path, g) => <Breath key={g} g={g} path={path} time={time} glow={light.glow} />)}
    </Group>
  );
}
function Breath({ g, path, time, glow }: { g: number; path: SkPath; time: SharedValue<number>; glow: number }) {
  const o = useDerivedValue(() => glow * (0.30 + 0.30 * Math.sin(time.get() * (0.95 + g * 0.27) + g * 2.1)));
  return <Path path={path} color="rgb(255,196,120)" opacity={o} />;
}

function Beam({ time, light, k }: { time: SharedValue<number>; light: Light; k: number }) {
  const cx = 25 * k;
  const cy = (49 - STAGE.top) * k;
  const path = useMemo(() => Skia.Path.MakeFromSVGString(`M0 ${-2 * k}L${230 * k} ${-26 * k}V${26 * k}L0 ${2 * k}Z`)!, [k]);
  const move = useDerivedValue(() => [{ translateX: cx }, { translateY: cy }, { rotate: Math.sin(time.get() * 0.21) * 0.10 - 0.03 }, { scaleX: Math.cos(time.get() * 0.42) }] as Transforms3d);
  const o = useDerivedValue(() => light.glow * (0.25 + 0.75 * Math.abs(Math.cos(time.get() * 0.42))));
  if (light.glow < 0.3) return null;
  return (
    <Group blendMode="plus">
      <Circle cx={cx} cy={cy} r={20 * k}>
        <RadialGradient c={vec(cx, cy)} r={20 * k} colors={[`rgba(255,226,160,${0.8 * light.glow})`, 'rgba(255,190,100,0)']} />
      </Circle>
      <Group transform={move} opacity={o}>
        <Path path={path}>
          <RadialGradient c={vec(0, 0)} r={230 * k} colors={['rgba(255,232,176,0.42)', 'rgba(255,220,150,0.12)', 'rgba(255,220,150,0)']} />
        </Path>
      </Group>
    </Group>
  );
}

export const World = memo(function World({ width, height, level: nextLevel, light, time, tilt, me: nextMe, them: nextThem, gap, reachMe, reachThem, hopMe, hopThem, pokes, rockets, page, onReady }: WorldProps) {
  const wanted = usePictures(useMemo(() => needed(nextLevel, nextMe, nextThem), [nextLevel, nextMe, nextThem]));
  const { get } = wanted;
  // A new face or a new house appears when its pictures are in. Until then the
  // scene stays exactly as it was: nothing may ever blink out.
  const shown = useRef<{ level: number; me: Cast; them?: Cast }>(undefined);
  if (wanted.ready) shown.current = { level: nextLevel, me: nextMe, them: nextThem };
  const ready = !!shown.current;
  useEffect(() => {
    if (ready) onReady?.();
  }, [onReady, ready]);
  const { level, me, them } = shown.current ?? { level: nextLevel, me: nextMe, them: nextThem };
  const k = width / STAGE.w;
  const waterY = Math.round(height * WATER_AT);
  const { texture, h: shoreH } = useShore(level, light, get, ready, width);
  const here = useMemo(() => new Set(ARRIVALS.slice(0, level).map((a) => a.id)), [level]);
  const has = useCallback((id: string) => here.has(id), [here]);

  const sky = useMemo(() => Skia.RuntimeEffect.Make(SKY)!, []);
  const water = useMemo(() => Skia.RuntimeEffect.Make(WATER)!, []);
  const size = Math.min(width * 0.5, (height - waterY) * 0.98);
  const oy = waterY + (height - waterY) * 0.415;
  const cx = width / 2;

  const skyU = useDerivedValue(() => ({ res: [width, waterY], t: time.get(), c0: light.sky0, c1: light.sky1, c2: light.sky2, sun: [light.sunX, light.sunY], sunC: light.sun, disc: light.disc, size: 0.082 + 0.03 * light.warm, stars: light.stars, tilt: [tilt.get().x, tilt.get().y] }));
  const xa = useDerivedValue(() => cx - size * (0.435 + gap.get()));
  const xb = useDerivedValue(() => cx + size * (0.435 + gap.get()));
  const waterU = useDerivedValue(() => ({
    res: [width, height], t: time.get(), top: waterY, quay: shoreH, deep: light.deep, near: light.shore, hor: light.sky2, mid: light.sky1, glint: light.glint, sunX: light.sunX,
    path: Math.max(light.disc * (0.35 + 0.65 * light.warm), light.moon * 0.55), lamps: light.glow, pokes: pokes.get().map((v, i) => (i % 4 === 2 ? Math.max(0, Math.min(9, time.get() - v)) : v)), pair: [xa.get(), oy + size * 0.30, xb.get(), oy + size * 0.30], sizeO: size, tilt: [tilt.get().x, tilt.get().y],
  }));

  const useSlide = (d: number) => useDerivedValue(() => [{ translateX: tilt.get().x * d }, { translateY: tilt.get().y * d * 0.35 }] as Transforms3d);
  const [t2, t4, t7, t12] = [useSlide(2.5), useSlide(4), useSlide(7), useSlide(12)];
  const moonT = [{ translateX: 0.85 * width }, { translateY: 0.36 * waterY }, { scale: (width * 0.15) / SPRITES.moon.fw }, { translateX: -SPRITES.moon.fw / 2 }, { translateY: -SPRITES.moon.fh / 2 }] as Transforms3d;

  const sunK = (width * (0.19 + 0.07 * light.warm)) / SPRITES.sun.fw;
  const sunT = [{ translateX: light.sunX * width }, { translateY: light.sunY * waterY }, { scale: sunK }, { translateX: -SPRITES.sun.fw / 2 }, { translateY: -SPRITES.sun.fh / 2 }] as Transforms3d;
  // The sun is its own lamp, and turns to copper as it sinks.
  const sunLight = useMemo(() => ({ ...light, amb: [2.5, 2.05 - 0.85 * light.warm, 1.35 - 1.0 * light.warm] as RGB, left: [0.3, 0.24, 0.12] as RGB, right: [0.3, 0.24, 0.12] as RGB, back: [0.6, 0.4, 0.16] as RGB }), [light]);

  const useRock = (amp: number, sp: number, ph: number, drift: number) =>
    useDerivedValue(() => { const t = time.get(); return [{ translateX: Math.sin(t * 0.07 + ph) * drift * k }, { translateY: Math.sin(t * sp + ph) * 1.5 * k }, { rotate: Math.sin(t * sp * 0.8 + ph + 1) * amp }] as Transforms3d; });
  const boat1 = useRock(0.045, 1.05, 0, 10);
  const boat2 = useRock(0.05, 1.25, 2, 12);
  const float = useDerivedValue(() => { const t = time.get(); return [{ translateX: Math.sin(t * 0.09) * 14 * k }, { translateY: Math.sin(t * 0.31) * 5 * k }, { rotate: Math.sin(t * 0.4) * 0.03 }] as Transforms3d; });
  const ringMove = useDerivedValue(() => { const t = time.get(); return [{ translateX: xb.get() }, { translateY: oy + size * 0.34 + Math.sin(t * 1.05 + 2) * 2.4 }, { rotate: Math.sin(t * 0.7) * 0.03 }, { scale: (size * 0.86) / SPRITES.ring.fw }, { translateX: -SPRITES.ring.fw / 2 }, { translateY: -SPRITES.ring.fh / 2 }] as Transforms3d; });

  const joined = useDerivedValue(() => Math.max(0, Math.min(reachMe.get(), reachThem.get()) - 0.6) / 0.4 * (1 - Math.min(1, gap.get() * 6)));
  const heartT = useDerivedValue(() => { const t = time.get(); const b = 1 + 0.14 * Math.max(0, Math.sin(t * 5.4)) ** 3; return [{ translateX: cx }, { translateY: oy - size * 0.20 - 4 * Math.sin(t * 1.3) }, { scale: ((size * 0.27) / SPRITES.keep_heart.fw) * b }, { translateX: -SPRITES.keep_heart.fw / 2 }, { translateY: -SPRITES.keep_heart.fh / 2 }] as Transforms3d; });

  const fire = rockets && { rockets, time, width, waterY, night: light.stars > 0.2 };
  return (
    // The scene covers every pixel, so Android can give it a surface of its own.
    <Drawn opaque width={width} height={height + (page ? LIP : 0)}>
      <Group clip={Skia.XYWHRect(0, 0, width, waterY + 1)}>
        <Fill>
          <Shader source={sky} uniforms={skyU} />
        </Fill>
      </Group>
      {ready ? (
        <Group>
          {light.disc > 0.02 ? <Group clip={Skia.XYWHRect(0, 0, width, waterY)}><Group transform={sunT} opacity={light.disc}><Sprite name="sun" image={get('sun')} light={sunLight} glow={0.12} /></Group></Group> : null}
          {light.moon > 0.02 ? (
            <Group opacity={light.moon}>
              <Circle cx={0.85 * width} cy={0.36 * waterY} r={width * 0.24} blendMode="plus">
                <RadialGradient c={vec(0.85 * width, 0.36 * waterY)} r={width * 0.24} colors={['rgba(255,226,160,0.30)', 'rgba(255,214,140,0.07)', 'rgba(255,214,140,0)']} />
              </Circle>
              <Group transform={moonT}>
                <Sprite name="moon" image={get('moon')} light={light} glow={0.75} />
              </Group>
            </Group>
          ) : null}
          <Cloud name="cloud2" time={time} tilt={tilt} width={width} y={waterY * 0.07} scale={(width * 0.27) / 330} speed={1.5} start={0.86} get={get} light={light} />
          <Cloud name="cloud1" time={time} tilt={tilt} width={width} y={waterY * 0.335} scale={(width * 0.38) / 330} speed={2.6} start={0.44} get={get} light={light} />
          <Cloud name="cloud3" time={time} tilt={tilt} width={width} y={waterY * 0.42} scale={(width * 0.29) / 330} speed={3.5} start={1.42} get={get} light={light} />
          {fire ? <FireInTheSky {...fire} /> : null}
          {here.has('balloon') ? <Group transform={t2}><Prop piece={ARRIVALS.find((a) => a.id === 'balloon')!.pieces[0]} get={get} light={light} k={k} waterY={waterY} move={float} /></Group> : null}
          <Group transform={t2}>
            <Prop piece={FAR} get={get} light={light} k={k * 1.06} waterY={waterY} />
          </Group>
          <Group transform={t4}>
            {here.has('ferris') ? <Wheel time={time} get={get} light={light} k={k} waterY={waterY} /> : null}
          </Group>
        </Group>
      ) : null}
      <Group clip={Skia.XYWHRect(0, waterY - 1, width, height - waterY + 1 + LIP)}>
        <Fill>
          <Shader source={water} uniforms={waterU}>
            <ImageShader image={texture as unknown as SkImage} fit="fill" rect={{ x: 0, y: 0, width, height: shoreH }} tx="clamp" ty="decal" />
          </Shader>
        </Fill>
        {fire ? <FireOnTheWater {...fire} height={height} /> : null}
      </Group>
      {ready ? (
        <Group>
          <Group transform={t4}>
            <SkiaImage image={texture} x={-width * 0.015} y={waterY - shoreH * 1.03 + 1} width={width * 1.03} height={shoreH * 1.03} fit="fill" />
            {/* The same place and size as the village picture, so they sit exactly on it. */}
            <Group transform={[{ translateX: -width * 0.015 }, { translateY: waterY - shoreH * 1.03 + 1 }, { scale: 1.03 }]}>
              {here.has('lights') ? <Twinkle time={time} light={light} k={k} has={has} /> : null}
              {here.has('lighthouse') ? <Beam time={time} light={light} k={k} /> : null}
            </Group>
          </Group>
          <Group transform={t7}>
            {POLES.map((p) => <Prop key={`${p.x}m`} piece={p} get={get} light={light} k={k} waterY={waterY} mirror />)}
            {POLES.map((p) => <Prop key={p.x} piece={p} get={get} light={light} k={k} waterY={waterY} />)}
            {here.has('boat') ? <Prop piece={{ ...ARRIVALS[3].pieces[0], y: ARRIVALS[3].pieces[0].y + 2 }} get={get} light={light} k={k} waterY={waterY} move={boat1} mirror /> : null}
            {here.has('boat') ? <Prop piece={ARRIVALS[3].pieces[0]} get={get} light={light} k={k} waterY={waterY} move={boat1} /> : null}
            {here.has('boat2') ? <Prop piece={ARRIVALS.find((a) => a.id === 'boat2')!.pieces[0]} get={get} light={light} k={k} waterY={waterY} move={boat2} mirror /> : null}
            {here.has('boat2') ? <Prop piece={ARRIVALS.find((a) => a.id === 'boat2')!.pieces[0]} get={get} light={light} k={k} waterY={waterY} move={boat2} /> : null}
          </Group>
          <Group transform={t12}>
            {them ? null : <Group transform={ringMove}><Sprite name="ring" image={get('ring')} light={light} /></Group>}
            {them ? <FeltOtter cast={them} x={xb} y={oy} size={size} light={light} time={time} reach={reachThem} hop={hopThem} get={get} mirrored /> : null}
            <FeltOtter cast={me} x={xa} y={oy} size={size} light={light} time={time} reach={reachMe} hop={hopMe} get={get} />
            <Group transform={heartT} opacity={joined}>
              <Sprite name="keep_heart" image={get('keep_heart')} light={light} />
            </Group>
          </Group>
        </Group>
      ) : null}
      {fire ? <FireLight {...fire} /> : null}
      {page ? <Shoreline width={width} height={height} time={time} light={light} page={page} /> : null}
    </Drawn>
  );
});

export { OTTER_H, OTTER_W };
export const useStillTilt = () => useSharedValue({ x: 0, y: 0 });
