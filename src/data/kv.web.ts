const P = 'mio:';

export const kv = {
  get: (key: string): string | null => globalThis.localStorage?.getItem(P + key) ?? null,
  set: (key: string, value: string) => globalThis.localStorage?.setItem(P + key, value),
  remove: (key: string) => globalThis.localStorage?.removeItem(P + key),
  keys: (): string[] => Object.keys(globalThis.localStorage ?? {}).filter((k) => k.startsWith(P)).map((k) => k.slice(P.length)),
};
