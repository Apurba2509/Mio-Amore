/** AES from the phone itself (Keystore-grade code on Android and iOS, WebCrypto on the web). */
import { requireOptionalNativeModule } from 'expo';
import { AESEncryptionKey, aesDecryptAsync, aesEncryptAsync, AESSealedData, getRandomBytes } from 'expo-crypto';

import type { Aes } from './crypto';

/** Our own small module (modules/quick-key). Only in the Android app. */
const quick = requireOptionalNativeModule<{ scrypt: NonNullable<Aes['scrypt']> }>('QuickKey');

const keys = new Map<string, Promise<AESEncryptionKey>>();
/** Importing a key costs a native call, so the handful in use are kept. */
function imported(key: Uint8Array) {
  const id = key.join();
  let k = keys.get(id);
  if (!k) {
    k = AESEncryptionKey.import(key);
    if (keys.size > 12) keys.clear();
    keys.set(id, k);
  }
  return k;
}

export const phoneAes: Aes = {
  random: (n) => getRandomBytes(n),
  async encrypt(key, data, aad) {
    const sealed = await aesEncryptAsync(data, await imported(key), { additionalData: aad, nonce: { length: 12 }, tagLength: 16 });
    return sealed.combined() as Promise<Uint8Array>;
  },
  async decrypt(key, box, aad) {
    const out = await aesDecryptAsync(AESSealedData.fromCombined(box, { ivLength: 12, tagLength: 16 }), await imported(key), { additionalData: aad, output: 'bytes' });
    return out as Uint8Array;
  },
  ...(quick ? { scrypt: async (...a) => new Uint8Array(await quick.scrypt(...a)) } : {}),
};
