/** Browsers have no keychain, so on the web the key is only as safe as the browser profile. */
import type { Secrets } from './session';

export const secrets: Secrets = {
  get: async (k) => localStorage.getItem(`mio-secret:${k}`),
  set: async (k, v) => localStorage.setItem(`mio-secret:${k}`, v),
  remove: async (k) => localStorage.removeItem(`mio-secret:${k}`),
};
