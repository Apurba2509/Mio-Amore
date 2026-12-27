/** Browsers do not ring for us. The phone version is ring.ts. */
import type { Look } from '@/data/look';

import type { Card } from './cards';
import type { Reminder } from './reminders';

export const mayRemind = async () => false;
export const askThePhone = async () => false;
export const setReminders = async (_list: Reminder[]) => {};
export const ring = async (_cards: Card[], _look: Look, _photo?: string) => {};
export const putAway = async () => {};
export const onTapped = (_go: (url: string) => void) => () => {};
