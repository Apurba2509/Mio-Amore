/**
 * Showing each other where you are. Only ever when you switch it on, for as long
 * as you say, and sealed like everything else. Android keeps a notification up
 * the whole time, so nobody is ever watched without knowing it.
 */
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

import { BRAND } from '@/config/brand';
import { kv, live, session } from '@/data';
import { clock, dayOf, shortDate } from '@/lib/dates';

const TASK = 'where-i-am';
const UNTIL = 'sharing-until';

/** I said yes to one person. If it is somebody else by now, or nobody, then I have not said yes. */
export const until = () => {
  const [to, whom] = (kv.get(UNTIL) ?? '').split('|');
  return whom && whom === session.state.couple?.id ? Number(to) : 0;
};
export const isSharing = (now = Date.now()) => until() === -1 || until() > now;
export const untilText = (u: number) => (u === -1 ? 'until you switch it off' : dayOf(u) === dayOf() ? `until ${clock(u)}` : `until ${shortDate(dayOf(u))}, ${clock(u)}`);

async function here(l: Location.LocationObject) {
  // Android may wake only this task, without the rest of the app.
  if (session.state.status === 'boot') await session.boot();
  if (!isSharing()) return stopSharing();
  const { latitude: lat, longitude: lng, accuracy, speed } = l.coords;
  live.set({ spot: { lat, lng, acc: accuracy ? Math.round(accuracy) : undefined, speed: speed && speed > 0 ? speed : undefined, at: l.timestamp }, sharing: until() });
}

if (Platform.OS !== 'web') {
  TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(TASK, async ({ data }) => {
    const l = data?.locations?.at(-1);
    if (!l) return;
    await here(l).catch(() => {});
    // The app sleeps again as soon as this function is done, so it waits until the other phone has it.
    await Promise.race([live.flush(), new Promise((ok) => setTimeout(ok, 8000))]);
  });
}

/** Google would like to put a page of its own words over ours, about helping it to know where phones are. We manage without. */
const QUIETLY = { mayShowUserSettingsDialog: false };

let watching: Location.LocationSubscription | undefined;
/** Closer looks while the map is open. */
export async function watchHere(on: (p: { lat: number; lng: number }) => void) {
  if (!(await Location.getForegroundPermissionsAsync()).granted) return () => {};
  const last = await Location.getLastKnownPositionAsync().catch(() => null);
  if (last) on({ lat: last.coords.latitude, lng: last.coords.longitude });
  const sub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, distanceInterval: 4, timeInterval: 2500, ...QUIETLY }, (l) => {
    on({ lat: l.coords.latitude, lng: l.coords.longitude });
    if (isSharing()) void here(l);
  });
  return () => sub.remove();
}
export const mayFind = async () => (await Location.requestForegroundPermissionsAsync()).granted;
/** Location can also be switched off for the whole phone. */
export const isFindable = () => Location.hasServicesEnabledAsync().catch(() => true);

/** -1: until switched off. Says what went wrong, or how far it reaches. */
export async function shareSpot(to: number, them: string): Promise<'always' | 'open' | 'refused'> {
  if (!(await mayFind())) return 'refused';
  kv.set(UNTIL, `${to}|${session.state.couple?.id ?? ''}`);
  void Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced, ...QUIETLY }).then(here).catch(() => {});
  if (Platform.OS === 'web') return 'open';
  // iPhones ask separately whether this may go on in a pocket.
  if (Platform.OS === 'ios' && !(await Location.requestBackgroundPermissionsAsync()).granted) {
    watching ??= await Location.watchPositionAsync({ accuracy: Location.Accuracy.Balanced, distanceInterval: 15, ...QUIETLY }, (l) => void here(l));
    return 'open';
  }
  // An hour is for finding each other, so every corner counts. A whole evening is for knowing
  // where the other one is, and the battery should still be there at the end of it.
  const near = to > 0 && to - Date.now() < 2 * 3_600_000;
  await Location.startLocationUpdatesAsync(TASK, {
    accuracy: near ? Location.Accuracy.High : Location.Accuracy.Balanced,
    timeInterval: near ? 5000 : 30_000,
    distanceInterval: near ? 6 : 40,
    pausesUpdatesAutomatically: true,
    activityType: Location.ActivityType.OtherNavigation,
    showsBackgroundLocationIndicator: true,
    foregroundService: { notificationTitle: `${them} can see where you are`, notificationBody: `${untilText(to).replace(/^u/, 'U')}. Open ${BRAND.name} to stop.`, notificationColor: BRAND.colour, killServiceOnDestroy: false },
  });
  return 'always';
}

export async function stopSharing() {
  kv.remove(UNTIL);
  watching?.remove();
  watching = undefined;
  live.set({ spot: undefined, sharing: undefined }, true);
  if (Platform.OS !== 'web' && (await Location.hasStartedLocationUpdatesAsync(TASK).catch(() => false))) await Location.stopLocationUpdatesAsync(TASK).catch(() => {});
}

/** For the moment somebody else, or nobody, is at the other end. */
export const stopIfOver = () => (kv.get(UNTIL) && !isSharing() ? stopSharing() : Promise.resolve());
