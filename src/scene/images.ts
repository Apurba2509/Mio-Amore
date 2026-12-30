import { type SkImage, Skia, useImage } from '@shopify/react-native-skia';
import { Asset } from 'expo-asset';
import { useEffect, useMemo, useState } from 'react';

import { type SpriteName, SPRITES } from './sprites';

const loaded = new Map<SpriteName, SkImage>();
const loading = new Map<SpriteName, Promise<void>>();

function load(name: SpriteName): Promise<void> {
  let p = loading.get(name);
  if (!p) {
    p = (async () => {
      const asset = Asset.fromModule(SPRITES[name].src);
      if (!asset.localUri) await asset.downloadAsync();
      const image = Skia.Image.MakeImageFromEncoded(await Skia.Data.fromURI(asset.localUri ?? asset.uri));
      if (!image) throw new Error(`Could not read ${name}`);
      loaded.set(name, image);
    })();
    p.catch(() => loading.delete(name));
    loading.set(name, p);
  }
  return p;
}

/**
 * Any picture for a drawing: one that came with the app, a file, or one written out in letters (`data:`).
 * On Android Skia alone cannot open the last kind, and it says nothing: the picture is simply missing.
 */
export function useSkImage(source: number | string | undefined): SkImage | null {
  const letters = typeof source === 'string' && source.startsWith('data:') ? source : undefined;
  const opened = useImage(letters ? null : (source ?? null));
  const read = useMemo(() => (letters ? Skia.Image.MakeImageFromEncoded(Skia.Data.fromBase64(letters.slice(letters.indexOf(',') + 1))) : null), [letters]);
  return read ?? opened;
}

export type Pictures = (name: SpriteName) => SkImage | undefined;

/** For drawing outside a scene: waits, then hands over everything asked for. */
export async function loadPictures(names: readonly SpriteName[]): Promise<Pictures> {
  await Promise.allSettled(names.map(load));
  return (n) => loaded.get(n);
}

/** Loads what a scene needs and says when all of it is there. */
export function usePictures(names: readonly SpriteName[]): { get: Pictures; ready: boolean } {
  const key = [...new Set(names)].sort().join();
  const [, bump] = useState(0);
  const list = useMemo(() => key.split(',') as SpriteName[], [key]);
  useEffect(() => {
    let on = true;
    void Promise.allSettled(list.map(load)).then(() => on && bump((n) => n + 1));
    return () => {
      on = false;
    };
  }, [list]);
  return { get: (n) => loaded.get(n), ready: list.every((n) => loaded.has(n)) };
}
