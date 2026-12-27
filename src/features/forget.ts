/**
 * "This phone forgets everything." The documents, photos and keys go in Session.signOut, or in
 * Session.part when two people break up. This is all the rest: what the phone does for us outside
 * the app, and the copies it made on the way. It also runs at every start while nobody is signed in,
 * in case the last time was cut short.
 */
import { Image } from 'expo-image';
import { Directory, Paths } from 'expo-file-system';

import { forgetRolls } from './chat/develop';
import { stopSharing } from './map/spots';
import { refreshWidgets } from './out/hang';
import { silence } from './out/ring';

/** The picture library looks after its own shelf, and wants to be asked. */
const NOT_OURS = 'image_manager_disk_cache';

export async function forgetOutside() {
  forgetRolls();
  await Promise.allSettled([
    stopSharing(),
    refreshWidgets(),
    silence(),
    Image.clearMemoryCache(),
    Image.clearDiskCache(),
    (async () => {
      // Photos as they came from the gallery, films before they were made small, pictures of widgets.
      for (const f of Paths.cache.exists ? Paths.cache.list() : []) if (f instanceof Directory && f.name !== NOT_OURS) try { f.delete(); } catch { /* in use: the next start takes it */ }
    })(),
  ]);
}
