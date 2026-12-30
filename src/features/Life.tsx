/** Runs for as long as the app is open, whichever page it opened on: waking up, being here, hearing what arrives. */
import { type Href, router, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState, Linking } from 'react-native';
import { KeyboardController } from 'react-native-keyboard-controller';

import { AMORE, kv, outbox, session, themNow, useAlone, useSession } from '@/data';
import { playAmore } from '@/demo/partner';
import { openSquare } from '@/demo/square';
import { ask, isOpen, sheet, slip } from '@/paper/Over';
import { isCovered } from '@/scene/clock';

import { useArrivals } from './arrivals';
import { developRest } from './chat/develop';
import { toChat } from './chat/warm';
import { forgetOutside } from './forget';
import { useMissedLinks } from './links';
import { stopIfOver } from './map/spots';
import { useNews } from './news/useNews';
import { stayInTouch } from './online';
import { refreshWidgets, sendKisses } from './out/hang';
import { askThePhone, mayRemind, onTapped, putAway } from './out/ring';
import { keepWaking, openTheDoor } from './out/wake';
import { useMatches } from './together/Deck';
import { askAboutKeys } from './you/keys';

/** "Not now" is not "never": after two weeks it asks once more. Then the switch in your room is the place for it. */
const askedToRing = () => {
  const [n = 0, at = 0] = (kv.get('may-ring') ?? '').split('|').map(Number);
  return { n, soon: n > 1 || Date.now() - (at || 0) < 14 * 86_400_000 };
};

/** Where a question may come up by itself. */
const ROOMS = ['/', '/together', '/memories', '/piazza'];
/** Where somebody can be who has nobody: the first page, their account, and what they kept for themselves. */
const SOLO = ['/', '/you', '/mine'];

export function Life() {
  const path = usePathname();
  const where = useRef(path);
  useEffect(() => {
    where.current = path;
  }, [path]);
  const { couple, demo, handoffAsked, handoffWaiting, leftBy, status } = useSession();
  useEffect(() => {
    if (session.state.status === 'boot') void session.boot();
  }, []);
  useEffect(() => {
    if (!demo) return;
    const stop = [playAmore(), openSquare()];
    return () => stop.forEach((f) => f?.());
  }, [demo]);
  const alone = useAlone();
  useEffect(() => {
    if (alone && !SOLO.includes(path) && !path.startsWith('/lab')) router.dismissTo('/');
  }, [alone, path]);
  // Looked around long enough, or somebody has taken the seat in the meantime. What lies open belongs to the pretend couple.
  const pretended = useRef(demo);
  useEffect(() => {
    if (pretended.current && !demo) {
      void KeyboardController.dismiss();
      sheet.close();
      if (where.current !== '/') router.dismissTo('/');
    }
    pretended.current = demo;
  }, [demo]);
  // Posts and photos that did not get away last time.
  useEffect(() => {
    if (!couple) return;
    // Closed before a film was made small: only then is the part needed that can do it.
    const rest = async () => {
      if (outbox.list().some((p) => p.raw)) await import('./piazza/ready');
      await outbox.run();
    };
    void rest();
    void developRest();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void rest());
    return () => sub.remove();
  }, [couple]);
  useEffect(() => (status === 'in' && !demo ? stayInTouch() : undefined), [demo, status]);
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
  // It is over. What the phone still does for the two of us outside the app stops in the same moment.
  useEffect(() => session.onParted(() => void forgetOutside()), []);
  // The other one has ended it, now or while this phone was asleep. Said once, plainly, by us and not by a notification.
  useEffect(() => {
    if (leftBy === undefined || status !== 'in') return;
    void forgetOutside();
    void KeyboardController.dismiss();
    sheet.close();
    if (where.current !== '/') router.dismissTo('/');
    const t = setTimeout(() => {
      void ask({ keep: 'hug', title: `${leftBy || AMORE} has left`, body: 'Everything you two shared here is deleted, on both phones. What you kept only for yourself is still in your album. Be good to yourself today.', yes: 'All right' }).then(() => session.heardOfIt());
    }, 1400);
    return () => clearTimeout(t);
  }, [leftBy, status]);
  // Outside the app: the phone may wake us, widgets are renewed when you leave, and a tap on a notification leads somewhere.
  useEffect(() => {
    if (status !== 'in' || demo) return;
    void keepWaking().catch(() => {});
    void openTheDoor().catch(() => {});
    void putAway();
    sendKisses();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        void putAway();
        sendKisses();
      }
      else if (s === 'background') void refreshWidgets();
    });
    return () => sub.remove();
  }, [demo, status]);
  useEffect(() => {
    if (status === 'out') void forgetOutside();
    // Where I am was meant for one person. Parted, or paired with somebody else: nobody sees it until I say so again.
    else if (status === 'in' && !demo) void stopIfOver();
  }, [couple?.id, demo, status]);
  // Asked when there is somebody to hear from. Not on the first screen, before anybody knows why,
  // and never into the middle of something. It counts when it was answered, not when it was shown:
  // a phone call can come in between, and then nobody would ever hear from their person.
  useEffect(() => {
    if (status !== 'in' || demo || !couple || askedToRing().soon) return;
    const calm = () => AppState.currentState === 'active' && ROOMS.includes(where.current) && !isCovered() && !isOpen() && !KeyboardController.isVisible();
    let quiet = 0;
    const t = setInterval(async () => {
      quiet = calm() ? quiet + 1 : 0;
      if (Date.now() < from || quiet < 3) return;
      clearInterval(t);
      if (await mayRemind()) return;
      const yes = await ask({ keep: 'letter', title: `Do you want a notification when ${themNow().name} writes?`, body: 'Also for kisses and letters. At night they come without a sound. You can change all of it in your room.', yes: 'Yes please', no: 'Not now' });
      kv.set('may-ring', `${askedToRing().n + 1}|${Date.now()}`);
      if (yes && (await askThePhone())) await openTheDoor().catch(() => {});
    }, 2000);
    const from = Date.now() + 30_000;
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [couple?.id, demo, status]);
  // Whatever lay open belongs to the page you were on.
  useEffect(() => {
    const link = Linking.addEventListener('url', () => sheet.close());
    const tap = onTapped((url) => {
      sheet.close();
      if (url.startsWith('/chat')) toChat(url as Href);
      else router.navigate(url as Href);
    });
    return () => {
      link.remove();
      tap();
    };
  }, []);
  useNews(where);
  useMissedLinks();
  useMatches();
  useArrivals();
  return null;
}
