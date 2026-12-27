/** From the phone's photos or camera to something we can keep: smaller, without the place it was taken, with a tiny preview. */
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { blobs, bytesOf, files, useBlob } from '@/data';
import { newId } from '@/data/store';
import type { Photo } from '@/data/types';
import { DEMO_PHOTOS } from '@/demo/seed';

/** Sharp on any phone, and small enough to travel on a bad connection. */
const LONGEST = 1600;

/** `ours` false: only on this phone for now (under the name `id`, if it has one already). What goes to the square has no business in our private space. */
export async function keepPicture(uri: string, width: number, height: number, { ours = true, id }: { ours?: boolean; id?: string } = {}): Promise<Photo> {
  const k = Math.min(1, LONGEST / Math.max(width, height));
  const size = { width: Math.round(width * k), height: Math.round(height * k) };
  // Painting it anew also leaves out what the camera wrote into it: where, when, which phone.
  const big = await (await ImageManipulator.manipulate(uri).resize(size).renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  const dot = await (await ImageManipulator.manipulate(big.uri).resize({ width: 20 }).renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.5, base64: true });
  const bytes = await bytesOf(big.uri);
  const blob = ours ? await blobs.put(bytes, 'jpg') : (id ?? `${newId()}_jpg`);
  if (!ours) await files.write(blob, bytes);
  return { blob, w: size.width, h: size.height, ...(dot.base64 && dot.base64.length < 1600 ? { tiny: `data:image/jpeg;base64,${dot.base64}` } : {}) };
}

export type Picked = { uri: string; width: number; height: number };
/** Choosing takes no permission: the phone shows its own picker and hands over only what was picked. */
export async function choosePhotos(max = 1): Promise<Picked[]> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: max > 1, selectionLimit: max, quality: 1 });
  return r.canceled ? [] : r.assets.slice(0, max).map(({ uri, width, height }) => ({ uri, width, height }));
}
/** Undefined when the camera may not be used, an empty list when nothing was taken. */
export async function takePhoto(): Promise<Picked[] | undefined> {
  if (!(await ImagePicker.requestCameraPermissionsAsync()).granted) return undefined;
  const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
  return r.canceled ? [] : r.assets.map(({ uri, width, height }) => ({ uri, width, height }));
}

/** Something an Image can show, as soon as it is on this phone. */
export function usePicture(blob: string | undefined): number | { uri: string } | undefined {
  const demo = blob ? DEMO_PHOTOS[blob] : undefined;
  const uri = useBlob(demo ? undefined : blob);
  return demo ?? (uri ? { uri } : undefined);
}
