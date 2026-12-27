/** Put around a page that stays where it is while something else lies in front of it. See `InSight` in the data. */
import { useIsFocused } from 'expo-router';
import { type ReactNode, useLayoutEffect, useState } from 'react';

import { InSight, Sight } from '@/data';

export function Room({ children }: { children: ReactNode }) {
  const front = useIsFocused();
  const [sight] = useState(() => new Sight());
  useLayoutEffect(() => sight.set(front), [front, sight]);
  return <InSight value={sight}>{children}</InSight>;
}
