/** Browsers have no home screen. The real ones are Widgets.android.tsx and Widgets.ios.tsx. */
import type { Hung, Wall, WidgetName } from './names';

export const WIDGETS: Partial<Record<WidgetName, Hung>> | undefined = undefined;
export const wall: Wall | undefined = undefined;
/** Where a picture for a notification has to lie. */
export const place: string | undefined = undefined;
