/**
 * Hearts, confetti and sparkles over everything. Call burst(...) from anywhere.
 * One Skia canvas that only exists while something is in the air.
 */
import { createPicture, Picture, Skia, useImage } from '@shopify/react-native-skia';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useDerivedValue, useFrameCallback, useReducedMotion, useSharedValue } from 'react-native-reanimated';

import { prefs } from '@/data/prefs';
import { Drawn } from '@/scene/Drawn';

import { KEEP } from './keep';

type Kind = 'hearts' | 'kisses' | 'confetti' | 'sparkles' | 'drops';
export interface BurstSpec {
  kind?: Kind;
  x?: number;
  y?: number;
  n?: number;
  /** 1 = normal, 2 = twice as far. */
  power?: number;
}

interface Bit {
  t0: number;
  life: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  r: number;
  vr: number;
  s: number;
  c: string;
  shape: number;
  sway: number;
}

const HEARTS = ['#B0223C', '#C8485A', '#E4A09A'];
/** Torn paper, in the colours of the houses. */
const PAPER = ['#C62A44', '#F0C258', '#6E9468', '#3F78A0', '#EFA3A0', '#FFF6E6', '#D9765A'];
const HEART_BOX = 398;
const STAR = 'M0 -10C1.2 -3 3 -1.2 10 0C3 1.2 1.2 3 0 10C-1.2 3 -3 1.2 -10 0C-3 -1.2 -1.2 -3 0 -10Z';

let fire: ((spec: BurstSpec) => void) | undefined;
export const burst = (spec: BurstSpec = {}) => fire?.(spec);

const pick = <A,>(a: readonly A[]) => a[Math.floor(Math.random() * a.length)];

function make(spec: BurstSpec, w: number, h: number): Bit[] {
  const { kind = 'hearts', x = w / 2, y = h * 0.45, power = 1 } = spec;
  const n = Math.min(70, spec.n ?? (kind === 'confetti' ? 54 : 16));
  const now = Date.now();
  return Array.from({ length: n }, (_, i) => {
    const up = kind === 'hearts' || kind === 'kisses';
    const a = up ? -Math.PI / 2 + (Math.random() - 0.5) * 1.9 : Math.random() * Math.PI * 2;
    const v = (up ? 120 + Math.random() * 190 : kind === 'confetti' ? 170 + Math.random() * 420 : 60 + Math.random() * 190) * power;
    return {
      t0: now + (up ? i * 16 : 0),
      life: up ? 1300 + Math.random() * 700 : kind === 'confetti' ? 2000 + Math.random() * 900 : 700 + Math.random() * 500,
      x: x + (Math.random() - 0.5) * 18,
      y: y + (Math.random() - 0.5) * 12,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - (kind === 'confetti' ? 190 : 0),
      g: up ? -26 : kind === 'confetti' ? 560 : 70,
      r: (Math.random() - 0.5) * (up ? 0.7 : 6),
      vr: (Math.random() - 0.5) * (up ? 1.2 : 11),
      s: up ? 0.75 + Math.random() * 1.35 : kind === 'confetti' ? 0.8 + Math.random() * 0.7 : 0.35 + Math.random() * 0.75,
      c: kind === 'sparkles' ? pick(['#FFE28A', '#FFFFFF', '#FFC93D']) : kind === 'drops' ? pick(['#BFE4FF', '#FFFFFF', '#8FD0FF']) : up ? pick(HEARTS) : pick(PAPER),
      shape: up ? 0 : kind === 'confetti' ? 1 : kind === 'sparkles' ? 2 : 3,
      sway: Math.random() * 6,
    };
  });
}

function Air({ bits, flying, width, height }: { bits: ReturnType<typeof useSharedValue<Bit[]>>; flying: boolean; width: number; height: number }) {
  const clock = useSharedValue(0);
  const tick = useFrameCallback((f) => {
    'worklet';
    clock.set(f.timestamp);
  }, false);
  useEffect(() => tick.setActive(flying), [flying, tick]);
  const heart = useImage(KEEP.heart.day);
  const star = useMemo(() => Skia.Path.MakeFromSVGString(STAR)!, []);
  const picture = useDerivedValue(() => {
    clock.get();
    const now = Date.now();
    return createPicture((canvas) => {
      const paint = Skia.Paint();
      paint.setAntiAlias(true);
      for (const b of bits.get()) {
        const ms = now - b.t0;
        if (ms < 0 || ms > b.life) continue;
        const t = ms / 1000;
        const u = ms / b.life;
        const drag = b.shape === 1 ? (1 - Math.exp(-2.1 * t)) / 2.1 : (1 - Math.exp(-2.6 * t)) / 2.6;
        const x = b.x + b.vx * drag + Math.sin(t * 3 + b.sway) * (b.shape === 0 ? 10 : 5);
        const y = b.y + b.vy * drag + 0.5 * b.g * t * t * (b.shape === 1 ? 0.62 : 1);
        const grow = Math.min(1, ms / 170);
        const s = b.s * grow * (b.shape === 0 ? 1 - 0.25 * u : 1);
        paint.setColor(Skia.Color(b.c));
        paint.setAlphaf(u > 0.62 ? 1 - (u - 0.62) / 0.38 : 1);
        canvas.save();
        canvas.translate(x, y);
        canvas.rotate(((b.r + b.vr * t) * 180) / Math.PI, 0, 0);
        if (b.shape === 1) {
          canvas.scale(s, s * Math.cos(t * 7 + b.sway));
          canvas.drawRect(Skia.XYWHRect(-4, -6, 8, 12), paint);
        } else if (b.shape === 3) {
          canvas.drawCircle(0, 0, 6 * s, paint);
        } else if (b.shape === 0) {
          const w = 34 * s;
          if (heart) canvas.drawImageRect(heart, Skia.XYWHRect(0, 0, HEART_BOX, HEART_BOX), Skia.XYWHRect(-w / 2, -w / 2, w, w), paint);
        } else {
          canvas.scale(s, s);
          canvas.drawPath(star, paint);
        }
        canvas.restore();
      }
    });
  });
  return (
    <Drawn width={width} height={height} density={2}>
      <Picture picture={picture} />
    </Drawn>
  );
}

export function BurstLayer() {
  const { width, height } = useWindowDimensions();
  const [flying, setFlying] = useState(false);
  // Making a canvas as large as the screen takes a moment, so it is made ahead,
  // when nothing else is going on. Empty, it is not drawn at all.
  const [there, setThere] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setThere(true), 4500);
    return () => clearTimeout(t);
  }, []);
  const bits = useSharedValue<Bit[]>([]);
  const live = useRef<Bit[]>([]);
  const still = useReducedMotion();

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const land = () => {
      const now = Date.now();
      live.current = live.current.filter((b) => now < b.t0 + b.life);
      if (live.current.length) timer = setTimeout(land, 500);
      else setFlying(false);
    };
    fire = (spec) => {
      const quiet = still || prefs.get().calm;
      const next = make(quiet ? { ...spec, n: Math.min(6, spec.n ?? 6) } : spec, width, height);
      const now = Date.now();
      live.current = [...live.current.filter((b) => now < b.t0 + b.life), ...next].slice(-150);
      bits.set(live.current);
      setThere(true);
      setFlying(true);
      clearTimeout(timer);
      timer = setTimeout(land, 1500);
    };
    return () => {
      clearTimeout(timer);
      fire = undefined;
    };
  }, [bits, height, still, width]);

  return there ? (
    <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none', opacity: flying ? 1 : 0 }]}>
      <Air bits={bits} flying={flying} width={width} height={height} />
    </View>
  ) : null;
}
