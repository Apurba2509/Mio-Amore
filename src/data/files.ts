/** Media files, kept in the app's own folder. */
import { Directory, File, Paths } from 'expo-file-system';

import type { Files } from './blobs';

let folder: Directory | undefined;
const dir = () => {
  if (!folder) {
    folder = new Directory(Paths.document, 'media');
    if (!folder.exists) folder.create({ intermediates: true });
  }
  return folder;
};
/** "abc_jpg" is stored as abc.jpg so every player and viewer recognises it. */
const file = (id: string) => new File(dir(), id.replace(/_(\w+)$/, '.$1'));

export const files: Files = {
  has: async (id) => file(id).exists,
  size: async (id) => file(id).size,
  write: async (id, bytes) => {
    const f = file(id);
    if (!f.exists) f.create();
    await f.write(bytes);
  },
  read: async (id) => new Uint8Array(await file(id).bytes()),
  remove: async (id) => {
    const f = file(id);
    if (f.exists) f.delete();
  },
  clear: async () => {
    if (dir().exists) dir().delete();
    folder = undefined;
  },
  uri: async (id) => file(id).uri,
};

/** What a picker, the camera or the recorder just made. */
export const bytesOf = async (uri: string) => new Uint8Array(await new File(uri).bytes());
