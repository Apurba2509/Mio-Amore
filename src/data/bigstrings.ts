/**
 * Firestore turns bytes into text with `String.fromCharCode.apply(null, everything)`.
 * Browsers swallow that. Hermes, the engine on phones, has only so much room for
 * the arguments of one call and gives up ("Maximum call stack size exceeded"), so
 * no piece of a photo above roughly 100 KB could be sent or read. Found on
 * Android with a short film; the tests on a computer never saw it.
 *
 * Here the same call is done in portions. Import this before Firestore.
 */
const from = String.fromCharCode;
const { apply } = Function.prototype;
const PORTION = 8192;

Object.defineProperty(from, 'apply', {
  configurable: true,
  writable: true,
  value(self: unknown, codes: number[] | Uint8Array | undefined) {
    if (!codes || codes.length <= PORTION) return apply.call(from, self, codes ?? []);
    let text = '';
    for (let i = 0; i < codes.length; i += PORTION) text += apply.call(from, self, codes.slice(i, i + PORTION));
    return text;
  },
});

export {};
