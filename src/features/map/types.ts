import type { ReactElement, Ref } from 'react';

import type { Place } from '@/lib/ways';

export interface PaperHandle {
  /** Moves so that all of these are in the picture. */
  show(places: Place[], ms?: number): void;
}
export interface PaperMapProps {
  ref?: Ref<PaperHandle>;
  night: boolean;
  /** Free room around what is shown: the paper at the bottom, the tag at the top. */
  room: { top: number; bottom: number };
  start: Place[];
  pins: { id: string; at: Place; what: ReactElement }[];
  /** lng, lat pairs. */
  line?: [number, number][];
  /** Nobody knows the way: only a loose string from one to the other. */
  loose?: boolean;
  thread: string;
  shade: string;
  /** A finger moved the map. From then on it should not wander off by itself. */
  onMoved?: () => void;
}
export const boundsOf = (p: Place[]): [number, number, number, number] => {
  const [w, s, e, n] = [Math.min(...p.map((q) => q.lng)), Math.min(...p.map((q) => q.lat)), Math.max(...p.map((q) => q.lng)), Math.max(...p.map((q) => q.lat))];
  // Two people in one room are still a street, not a dot.
  const pad = Math.max(0.0012, (Math.max(e - w, n - s) || 0) * 0.04);
  return [w - pad, s - pad, e + pad, n + pad];
};
/** A line without points is not a line: a phone's map refuses it, and then never takes the real one. So: a list with nothing in it. */
export const lineOf = (line?: [number, number][]) => ({
  type: 'FeatureCollection' as const,
  features: line && line.length > 1 ? [{ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: line } }] : [],
});
