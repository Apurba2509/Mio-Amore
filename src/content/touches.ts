import type { TouchKind } from '@/data/types';
import type { KeepName } from '@/paper/keep';

export interface Touch {
  id: TouchKind;
  keep: KeepName;
  /** Under the thing you send: "Send Asha ..." */
  says: string;
  /** What arrives: "Asha ..." for one, and for a few in a row. */
  one: string;
  many: (n: number) => string;
}

/** The small things you send without needing a reason. */
export const TOUCHES: Touch[] = [
  { id: 'kiss', keep: 'kiss', says: 'a kiss', one: 'sent you a kiss', many: (n) => `sent you ${n} kisses` },
  { id: 'hug', keep: 'hug', says: 'a hug', one: 'is hugging you', many: (n) => `hugged you ${n} times` },
  { id: 'miss', keep: 'miss', says: '“I miss you”', one: 'misses you', many: (n) => `misses you, ${n} times over` },
  { id: 'proud', keep: 'proud', says: '“So proud”', one: 'is proud of you', many: () => 'is so, so proud of you' },
  { id: 'poke', keep: 'poke', says: 'a poke', one: 'poked you', many: (n) => `poked you ${n} times` },
  { id: 'tuck', keep: 'tuck', says: '“Sleep well”', one: 'tucked you in. Buonanotte', many: () => 'tucked you in. Buonanotte' },
];
export const touchOf = (id: TouchKind) => TOUCHES.find((t) => t.id === id);
