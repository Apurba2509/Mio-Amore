/** Runs for as long as the app is open, whichever page it opened on: waking up, being here, hearing what arrives. */
import { type Href, router } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Linking } from 'react-native';

import { kv, outbox, session, themNow, useSession } from '@/data';
import { playAmore } from '@/demo/partner';
import { openSquare } from '@/demo/square';
import { ask, sheet, slip } from '@/paper/Over';

import { useArrivals } from './arrivals';
import { refreshWidgets } from './out/hang';
import { askThePhone, mayRemind, onTapped, putAway } from './out/ring';
import { keepWaking, openTheDoor } from './out/wake';
import { askAboutKeys } from './you/keys';

export function Life() {
  const { couple, demo, handoffAsked, handoffWaiting, status } = useSession();
  useEffect(() => {
    if (session.state.status === 'boot') void session.boot();
  }, []);
  useEffect(() => {
    if (!demo) return;
    const stop = [playAmore(), openSquare()];
    return () => stop.forEach((f) => f?.());
  }, [demo]);
  // Posts that did not get away last time.
  useEffect(() => {
    if (!couple) return;
    void outbox.run();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void outbox.run());
    return () => sub.remove();
  }, [couple]);
  useEffect(() => {
    if (!handoffAsked) return;
    const t = setTimeout(() => void askAboutKeys(themNow().name), 1200);
    return () => clearTimeout(t);
    // Asked once. A change of the nickname is no reason to ask again.
     
  }, [handoffAsked]);
  useEffect(() => {
    if (!handoffWaiting || !couple) return;
    const t = setTimeout(() => slip({ keep: 'letter', title: `Ask ${themNow().name} to open the app`, body: 'You have a new key. As soon as they say yes on their phone, your old letters and photos open again here.', ms: 9000 }), 2500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handoffWaiting, couple?.id]);
  // Outside the app: the phone may wake us, widgets are renewed when you leave, and a tap on a notification leads somewhere.
  useEffect(() => {
    if (status !== 'in' || demo) return;
    void keepWaking().catch(() => {});
    void openTheDoor().catch(() => {});
    void putAway();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void putAway();
      else if (s === 'background') void refreshWidgets();
    });
    return () => sub.remove();
  }, [demo, status]);
  useEffect(() => {
    if (status === 'out') void refreshWidgets();
  }, [status]);
  // Asked once, when there is somebody to hear from. Not on the first screen, before anybody knows why.
  useEffect(() => {
    if (status !== 'in' || demo || !couple || kv.get('may-ring')) return;
    const t = setTimeout(async () => {
      if (await mayRemind()) return;
      kv.set('may-ring', '1');
      const yes = await ask({ keep: 'letter', title: `Shall I ring when ${themNow().name} writes?`, body: 'For messages, kisses and letters. At night only a whisper. You can change all of it in your room.', yes: 'Yes please', no: 'Not now' });
      if (yes && (await askThePhone())) await openTheDoor().catch(() => {});
    }, 40_000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [couple?.id, demo, status]);
  // Whatever lay open belongs to the page you were on.
  useEffect(() => {
    const link = Linking.addEventListener('url', () => sheet.close());
    const tap = onTapped((url) => {
      sheet.close();
      router.navigate(url as Href);
    });
    return () => {
      link.remove();
      tap();
    };
  }, []);
  useArrivals();
  return null;
}
