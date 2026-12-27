/** From feelings to faces. */
import type { Cast, EyesName, MouthName } from '@/scene/FeltOtter';

type Face = Pick<Cast, 'eyes' | 'mouth' | 'blush'>;
const f = (eyes: EyesName, mouth: MouthName, blush: 0 | 1 | 2 = 1): Face => ({ eyes, mouth, blush });

export const FACES: Record<string, Face> = {
  happy: f('happy', 'smile'), loved: f('hearts', 'w', 2), excited: f('sparkle', 'open'), calm: f('sleep', 'smile'), silly: f('wink', 'tongue'), cozy: f('happy', 'w', 2), proud: f('happy', 'teeth'),
  missing: f('teary_sad', 'w'), shy: f('side', 'wavy', 2), hungry: f('dot', 'open'), sleepy: f('sleep', 'o'), meh: f('flat', 'pout', 0), tired: f('flat', 'wavy', 0), stressed: f('swirl', 'wavy', 0),
  anxious: f('wide_up', 'wavy', 0), sad: f('teary_sad', 'frown', 0), lonely: f('teary_sad', 'pout', 0), grumpy: f('flat_angry', 'frown', 0), crampy: f('flat_sad', 'wavy', 0), sick: f('sleep_sad', 'wavy', 2),
};
export const faceFor = (mood?: string): Face => FACES[mood ?? ''] ?? f('dot', 'w');
export const REACT: Record<string, Face> = { kiss: f('happy', 'kiss', 2), hug: f('happy', 'smile', 2), miss: f('teary', 'w', 2), proud: f('sparkle', 'open', 2), poke: f('wide', 'o'), tuck: f('sleep', 'w', 2) };
