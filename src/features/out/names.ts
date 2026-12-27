/**
 * What the widgets are called, and what the two kinds of phone can do with them. In a file of its
 * own: on Android "./Widgets" is Widgets.android.tsx, so that one can not borrow anything from there.
 */
export interface Shown {
  /** The painted picture, as a file the widget may read. */
  uri: string;
  /** For people who listen instead of look. */
  say: string;
  /** Where a tap leads. */
  url: string;
}
export type WidgetName = 'Days' | 'Note' | 'Game' | 'Stamp' | 'Ticket' | 'Print';
export const NAMES: WidgetName[] = ['Days', 'Note', 'Game', 'Stamp', 'Ticket', 'Print'];

/** iPhones: a list of pictures, each for its own hour. */
export interface Hung {
  show(list: { at: number; props: Shown }[]): void;
}

/** Android: our own frames (modules/home-screen). Sizes in dp. */
export interface Wall {
  /** Where the pictures have to lie. */
  folder: string;
  frames(): { name: string; id: number; w: number; h: number }[];
  /** A plan as described in Wall.kt, or null to take everything personal down. */
  hang(name: WidgetName, plan: string | null): Promise<void>;
  /** Kisses that were sent from the home screen, and still have to leave. Asking takes them. */
  takeKisses(): number;
}
