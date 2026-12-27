/** How much has come from the other person since I last looked. */
import { useMemo } from 'react';

import { useDoc, useList, useSession } from '@/data';
import { saidAt } from '@/data/receipts';

export function useUnread() {
  const { uid } = useSession();
  const msgs = useList('msg');
  const upTo = useDoc('seen', uid && `seen:${uid}`)?.d.upTo ?? 0;
  return useMemo(() => msgs.reduce((n, m) => (m.by !== uid && saidAt(m) > upTo ? n + 1 : n), 0), [msgs, uid, upTo]);
}
