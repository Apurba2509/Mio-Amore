import type { CardName } from '@/paper/theme';

export interface Mood {
  id: string;
  label: string;
  /** The colour of the stamp. Faces live in features/home/casting.ts. */
  tone: CardName;
  /** Said to the other person: "Asha is ..." */
  is: string;
  /** For the other person: one small, kind idea. Never an instruction to fix anything. */
  tip?: string;
}

/** Twenty, because "sad / ok / happy" is what every other app has. */
export const MOODS: Mood[] = [
  { id: 'happy', label: 'Happy', tone: 'butter', is: 'is happy' },
  { id: 'loved', label: 'Loved', tone: 'blush', is: 'feels loved' },
  { id: 'excited', label: 'Excited', tone: 'cream', is: 'is excited', tip: 'Ask what it is about. Let them tell you all of it.' },
  { id: 'calm', label: 'Calm', tone: 'sage', is: 'is calm' },
  { id: 'silly', label: 'Silly', tone: 'butter', is: 'is feeling silly', tip: 'Match the energy. Send something ridiculous.' },
  { id: 'cozy', label: 'Cozy', tone: 'cream', is: 'is cozy' },
  { id: 'proud', label: 'Proud', tone: 'marina', is: 'is proud', tip: 'Say you noticed, and say what exactly you noticed.' },
  { id: 'missing', label: 'Missing you', tone: 'marina', is: 'misses you', tip: 'A voice note works better than a text here.' },
  { id: 'shy', label: 'Shy', tone: 'blush', is: 'is feeling shy' },
  { id: 'hungry', label: 'Hungry', tone: 'cream', is: 'is hungry', tip: 'You know what to do. Food first, talking later.' },
  { id: 'sleepy', label: 'Sleepy', tone: 'marina', is: 'is sleepy', tip: 'Tuck them in instead of starting a long chat.' },
  { id: 'meh', label: 'Meh', tone: 'marina', is: 'is feeling meh', tip: 'Nothing to solve. Just be around.' },
  { id: 'tired', label: 'Tired', tone: 'marina', is: 'is worn out', tip: 'Take one small thing off their plate today.' },
  { id: 'stressed', label: 'Stressed', tone: 'cream', is: 'is stressed', tip: 'Ask: do you want help, or do you want to vent?' },
  { id: 'anxious', label: 'Anxious', tone: 'marina', is: 'is anxious', tip: 'Short, warm messages. Tell them you are there.' },
  { id: 'sad', label: 'Sad', tone: 'marina', is: 'is sad', tip: 'Ask once what happened, then just stay close.' },
  { id: 'lonely', label: 'Lonely', tone: 'marina', is: 'is lonely', tip: 'Call. Even five minutes.' },
  { id: 'grumpy', label: 'Grumpy', tone: 'blush', is: 'is grumpy', tip: 'It may not be about you. Give it a little room.' },
  { id: 'crampy', label: 'Crampy', tone: 'blush', is: 'has cramps', tip: 'Something warm, something sweet, and no questions.' },
  { id: 'sick', label: 'Unwell', tone: 'sage', is: 'is not feeling well', tip: 'Check in later too, not only now.' },
];

export const moodOf = (id?: string) => MOODS.find((m) => m.id === id);

export const NEEDS = [
  { id: 'hug', label: 'A hug', says: 'and would love a hug' },
  { id: 'listen', label: 'Just listen', says: 'and wants you to just listen' },
  { id: 'talk', label: 'To talk', says: 'and wants to talk' },
  { id: 'laugh', label: 'A laugh', says: 'and could use a laugh' },
  { id: 'food', label: 'Something yummy', says: 'and would like something yummy' },
  { id: 'help', label: 'Some help', says: 'and could use some help' },
  { id: 'space', label: 'A little space', says: 'and needs a little space' },
  { id: 'none', label: 'Nothing, just telling you', says: '' },
] as const;
export const needOf = (id?: string) => NEEDS.find((n) => n.id === id);
