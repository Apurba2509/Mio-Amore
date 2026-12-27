/**
 * The phone knows the second it is back online. The database does not: it waits longer and longer
 * between two tries, up to a minute, and after a tunnel that feels like something is stuck. The
 * same goes for an app that was put aside for a while: its connection may be dead without knowing it.
 */
import * as Network from 'expo-network';
import { AppState } from 'react-native';

import { blobs, outbox, session } from '@/data';

/** Android cuts connections of an app that nobody looks at. After this long we no longer trust ours. */
const ASIDE = 30_000;

export function stayInTouch() {
  let was: Network.NetworkState | undefined;
  let left = 0;
  let last = 0;
  const again = async () => {
    // Networks come and go in bursts. Once is enough.
    if (Date.now() - last < 2500) return;
    last = Date.now();
    await session.freshen().catch(() => {});
    void blobs.push();
    void outbox.run();
  };
  // How it was at the beginning counts too: an app that is opened in a tunnel starts without.
  void Network.getNetworkStateAsync().then((now) => (was ??= now), () => {});
  const net = Network.addNetworkStateListener((now) => {
    const old = was;
    was = now;
    if (!now.isConnected) return;
    // "Reachable" alone is not enough to go by: in some places the phone can never confirm it.
    // And from the wifi out into the street is also a new beginning.
    if (old && (!old.isConnected || (now.isInternetReachable && !old.isInternetReachable) || old.type !== now.type)) void again();
  });
  const app = AppState.addEventListener('change', (s) => {
    if (s === 'background') left = Date.now();
    else if (s === 'active') {
      if (left && Date.now() - left > ASIDE) void again();
      left = 0;
    }
  });
  return () => {
    net.remove();
    app.remove();
  };
}
