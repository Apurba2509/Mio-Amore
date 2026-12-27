# quick-key

One function for Android: `scrypt`, which turns a password into a key.

`src/data/crypto.ts` can do the same in JavaScript, and does in a browser and
wherever this module is missing. But JavaScript on a phone needs about ten
seconds for it, and people would stare at "Making your key". This takes a
fraction of a second, with exactly the same result.

- `Scrypt.java`: the sums, RFC 7914, without any library.
- `QuickKeyModule.kt`: how JavaScript calls it (Expo Modules API).
- `src/data/aes.ts` in the app picks it up.

Check it against the official values and against Node:

    node scripts/check-scrypt.mjs
