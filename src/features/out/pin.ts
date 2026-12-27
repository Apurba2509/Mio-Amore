/** Hanging a widget up from inside the app (modules/home-screen). Only Android phones can do that, and not all of them. */
import { requireOptionalNativeModule } from 'expo';

import type { WidgetName } from './names';

const phone = requireOptionalNativeModule<{ canPin(): boolean; pin(name: string): Promise<boolean> }>('HomeScreen');

export const canPin = () => !!phone?.canPin();
/** The phone asks by itself. False if it cannot. */
export const pin = async (name: WidgetName) => (phone ? phone.pin(name).catch(() => false) : false);
