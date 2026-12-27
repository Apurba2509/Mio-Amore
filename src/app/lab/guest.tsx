/** Design lab: straight into Home with the pretend couple. /lab/guest */
import { router } from 'expo-router';
import { useEffect } from 'react';

import { session } from '@/data';
import { openDemo } from '@/demo/seed';

export default function Guest() {
  useEffect(() => {
    void (async () => {
      if (session.state.status === 'boot') await session.boot();
      if (!session.state.demo) await session.startDemo(openDemo);
      router.replace('/');
    })();
  }, []);
  return null;
}
