import type { Dye } from '@/data/look';
import { wool } from '@/features/chat/Ink';

/** Two people in the same colour still have to be told apart. */
export function woolFor(mine: Dye, theirs: Dye): [string, string] {
  if (mine !== theirs) return [wool(mine), wool(theirs)];
  return [wool(mine), wool(mine === 'cherry' ? 'marina' : 'cherry')];
}
