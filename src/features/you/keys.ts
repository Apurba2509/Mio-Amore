/** Somebody says they are your person, on a new phone with a new key. Only you can know that. */
import { session } from '@/data';
import { sayTrouble } from '@/features/start/trouble';
import { ask, slip } from '@/paper/Over';

export async function askAboutKeys(name: string) {
  const yes = await ask({ keep: 'letter', title: `Is ${name} on a new phone?`, body: 'A phone with a new key is asking for your old letters and photos. Call them first. Say yes only when you have heard it from them.', yes: 'It is them', no: 'Not now' });
  if (yes) await session.giveKeys().then(() => slip({ keep: 'letter', title: 'Handed over', body: 'It opens again on the other side.' }), sayTrouble);
  else session.declineKeys();
}
