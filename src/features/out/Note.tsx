/** Only Android lets an app design the whole notification. See Note.android.tsx. */
import type { Card } from './cards';

export const postNote: ((card: Card, o: { faceUri?: string; channel: string }) => Promise<void>) | undefined = undefined;
