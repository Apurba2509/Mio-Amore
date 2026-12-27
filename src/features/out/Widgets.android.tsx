/**
 * Android's side of the widgets. The frames themselves are our own small native
 * module (modules/home-screen), and everything in them is painted by paint.ts.
 */
import { requireOptionalNativeModule } from 'expo';
import { widgetsDirectory } from 'expo-widgets';

import type { Hung, Wall, WidgetName } from './names';

const phone = requireOptionalNativeModule<{ folder(): string; frames(): ReturnType<Wall['frames']>; hang(name: string, plan: string | null): Promise<void>; takeKisses(): number }>('HomeScreen');

export const WIDGETS: Partial<Record<WidgetName, Hung>> | undefined = undefined;
export const wall: Wall | undefined = phone ? { folder: phone.folder(), frames: () => phone.frames(), hang: (name, plan) => phone.hang(name, plan), takeKisses: () => phone.takeKisses() } : undefined;
/** Android writes it with one slash, which is allowed, but nobody else reads that. */
export const place: string | undefined = widgetsDirectory?.replace(/^file:\/(?!\/)/, 'file:///');
