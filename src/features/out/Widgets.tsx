/** Browsers have no home screen. The real ones are Widgets.android.tsx and Widgets.ios.tsx. */
export interface Shown {
  /** The painted picture, as a file the widget may read. */
  uri: string;
  /** For people who listen instead of look. */
  say: string;
  /** Where a tap leads. */
  url: string;
}
export type WidgetName = 'Days' | 'Ticket' | 'Stamp' | 'Print';
export interface Hung {
  /** On iPhones several pictures can be hung up ahead of time, each for its own hour. */
  show(list: { at: number; props: Shown }[]): void;
}
export const WIDGETS: Record<WidgetName, Hung> | undefined = undefined;
export const place: string | undefined = undefined;
