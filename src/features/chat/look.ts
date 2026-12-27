/** Whose paper, and what you can put on somebody's words. */
import type { Dye } from '@/data/look';
import { FACES } from '@/features/home/casting';
import type { KeepName } from '@/paper/keep';
import type { CardName } from '@/paper/theme';
import type { Cast } from '@/scene/FeltOtter';

const PAPER: Record<Dye, CardName> = { cherry: 'blush', blush: 'blush', butter: 'butter', basil: 'sage', marina: 'marina', ink: 'cream' };
/** Everybody writes on paper of their own colour. If you wear the same, theirs is cream. */
export function papers(mine: Dye, theirs: Dye): { mine: CardName; theirs: CardName } {
  const [a, b] = [PAPER[mine], PAPER[theirs]];
  return { mine: a, theirs: a !== b ? b : a === 'cream' ? 'butter' : 'cream' };
}

/** The other half of what you can say without words: a keepsake, or your own otter pulling a face. */
export interface React {
  id: string;
  says: string;
  keep?: KeepName;
  face?: Pick<Cast, 'eyes' | 'mouth' | 'blush'>;
}
export const REACTS: React[] = [
  { id: 'heart', says: 'loves it', keep: 'heart' },
  { id: 'laugh', says: 'is laughing', face: FACES.excited },
  { id: 'aww', says: 'melts', face: FACES.loved },
  { id: 'wow', says: 'did not see that coming', face: { eyes: 'wide', mouth: 'o', blush: 1 } },
  { id: 'sad', says: 'feels with you', face: FACES.sad },
  { id: 'hug', says: 'gives you a hug', keep: 'hug' },
];
export const reactOf = (id: string) => REACTS.find((r) => r.id === id);

/** Little things that are fun to send large, besides the twenty faces. */
export const THINGS: KeepName[] = ['kiss', 'hug', 'heart', 'miss', 'proud', 'tuck', 'poke', 'cup'];
