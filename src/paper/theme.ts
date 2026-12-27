/** What the interface is made of. No screens, no panels: paper, card, ink, thread and wax. */
import { useDaylight } from '@/scene/daylight';

import { type Palette, PAPERS } from './palette';

export type { Card, CardName } from './palette';

export interface PaperTheme extends Palette {
  /** The tooth of the paper, as a picture that repeats. */
  fibre: number;
  /** Which way shadows fall: the window side changes with the sun. */
  lean: number;
}

const FIBRE = { day: require('#/assets/paper/cotton.png'), night: require('#/assets/paper/album.png') };

export function usePaper(): PaperTheme {
  const { light } = useDaylight();
  const room = light.glow > 0.72 ? 'night' : 'day';
  const lean = Math.max(-1, Math.min(1, (light.left[0] - light.right[0]) / 1.4));
  return { ...PAPERS[room], fibre: FIBRE[room], lean };
}

/** Shadows fall away from the window, and lengthen when the sun is low. */
export const rest = (p: PaperTheme, lift: 1 | 2 | 3 = 1) => {
  const x = p.lean * lift * 2.2;
  const y = 1.5 + lift * 2.4;
  const a = p.night ? 0.5 : 0.17 + lift * 0.03;
  return { boxShadow: `${(x * 0.3).toFixed(1)}px 1px 1.5px rgba(${p.shade},${a * 0.9}), ${x.toFixed(1)}px ${y.toFixed(1)}px ${4 + lift * 6}px rgba(${p.shade},${a})` };
};
