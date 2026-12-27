/** Short films: chosen, made small enough to travel, with a first picture. */
import * as ImagePicker from 'expo-image-picker';
import { getThumbnailAsync } from 'expo-video-thumbnails';
import { Platform } from 'react-native';
import { Video } from 'react-native-compressor';

/** Short enough to send on any connection without paying for storage. */
export const LONGEST_S = 20;

export interface PickedFilm {
  uri: string;
  width: number;
  height: number;
  ms: number;
}

export async function chooseFilm(): Promise<PickedFilm | 'long' | undefined> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'], videoMaxDuration: LONGEST_S, allowsEditing: Platform.OS === 'ios', quality: 1 });
  const a = r.canceled ? undefined : r.assets[0];
  if (!a) return undefined;
  const ms = a.duration ?? 0;
  if (ms > LONGEST_S * 1000 + 900) return 'long';
  return { uri: a.uri, width: a.width || 720, height: a.height || 1280, ms };
}

/** A moment after the beginning, because the very first picture is often black. */
export const firstPicture = (f: PickedFilm): Promise<string | undefined> => getThumbnailAsync(f.uri, { time: Math.min(400, f.ms / 3), quality: 0.8 }).then((c) => c.uri, () => undefined);

/** Runs while you are still writing the words to it. */
export async function makeReady(f: PickedFilm): Promise<{ uri: string; width: number; height: number }> {
  if (Platform.OS === 'web') return { uri: f.uri, width: f.width, height: f.height };
  const k = Math.min(1, 960 / Math.max(f.width, f.height));
  // About 150 KB a second: a 20 second film is 3 MB, and still looks good on a phone.
  const uri = await Video.compress(f.uri, { compressionMethod: 'manual', maxSize: 960, bitrate: 1_200_000, minimumFileSizeForCompress: 0 });
  return { uri, width: Math.round(f.width * k), height: Math.round(f.height * k) };
}
