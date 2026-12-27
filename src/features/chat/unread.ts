/** How much has come from the other person since I last looked. */
import { useDoc, useList, useSession } from '@/data';

export function useUnread() {
  const { uid } = useSession();
  const msgs = useList('msg');
  const upTo = useDoc('seen', uid && `seen:${uid}`)?.d.upTo ?? 0;
  let n = 0;
  for (let i = msgs.length - 1; i >= 0 && msgs[i].at > upTo; i--) if (msgs[i].by !== uid) n++;
  return n;
}
