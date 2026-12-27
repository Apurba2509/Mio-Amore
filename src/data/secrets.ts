/** Keys live in the Android Keystore / iOS Keychain. */
import * as SecureStore from 'expo-secure-store';

import type { Secrets } from './session';

const options: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

export const secrets: Secrets = {
  get: (k) => SecureStore.getItemAsync(k, options),
  set: (k, v) => SecureStore.setItemAsync(k, v, options),
  remove: (k) => SecureStore.deleteItemAsync(k, options),
};
