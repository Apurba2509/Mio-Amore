/** What a page that keeps to its end can do. The same on phones (`Held.tsx`) and in a browser (`Held.web.tsx`). */
import type { ComponentType } from 'react';
import type { ScrollViewProps } from 'react-native';

export interface Holding {
  /** How much of its lower end is covered to begin with. */
  room: number;
  /** How far the strip to write on sinks behind the keyboard. */
  sunk: number;
  /** Whether the newest is close enough to be found without help. */
  onLow: (low: boolean) => void;
  /** Whether it lies at its end, and goes along with what is said. */
  onStuck: (stuck: boolean) => void;
}

export interface Held {
  /** For the list: what it scrolls on. */
  Scroll: ComponentType<ScrollViewProps>;
  /** Everything has its place now. From here on it keeps to its end. */
  begin: () => void;
  /** To the newest, softly or at once, and stay there. */
  down: (softly?: boolean) => void;
  /** Somebody goes somewhere else on purpose. */
  leave: () => void;
  /** Where did that lead? If it was the end, it keeps to it again. */
  look: () => void;
  /** Back from somewhere else. If it should lie at its end, let it. */
  hold: () => void;
  /** Something is being added or taken away right now: go along softly. */
  expect: () => void;
  /** So much of its lower end is covered from now on. */
  cover: (height: number) => void;
}
