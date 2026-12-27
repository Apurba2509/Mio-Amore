/** Things in the air: a keepsake thrown from the page into the bay. */
import { Image } from 'expo-image';
import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { KEEP, type KeepName } from './keep';
import { usePaper } from './theme';

export interface Flight {
  id: number;
  keep: KeepName;
  from: { x: number; y: number };
  to: { x: number; y: number };
}

/** Only the page in front catches things. Home often still lies underneath, and must not. */
const layers: ((f: Flight) => void)[] = [];
let nextId = 1;
/** Throw something. It has a layer of its own, so nothing else is drawn again for it. */
export const toss = (f: Omit<Flight, 'id'>) => layers.at(-1)?.({ ...f, id: nextId++ });

export function FlightLayer({ onLand }: { onLand: (f: Flight) => void }) {
  const [flights, setFlights] = useState<Flight[]>([]);
  const front = useIsFocused();
  useEffect(() => {
    if (!front) return;
    const add = (f: Flight) => setFlights((all) => [...all.slice(-7), f]);
    layers.push(add);
    return () => void layers.splice(layers.indexOf(add), 1);
  }, [front]);
  const land = useCallback((f: Flight) => {
    setFlights((all) => all.filter((x) => x.id !== f.id));
    onLand(f);
  }, [onLand]);
  return flights.map((f) => <Flying key={f.id} flight={f} onLand={land} />);
}

function Flying({ flight, onLand }: { flight: Flight; onLand: (f: Flight) => void }) {
  const t = usePaper();
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withTiming(1, { duration: 640, easing: Easing.bezier(0.3, 0.1, 0.4, 1) }, (ok) => ok && scheduleOnRN(onLand, flight)));
  }, [flight, onLand, p]);
  const spin = ((flight.id * 37) % 60) - 30;
  const a = useAnimatedStyle(() => {
    const u = p.get();
    const { from, to } = flight;
    const arc = Math.min(150, Math.abs(from.y - to.y) * 0.35 + 60);
    return {
      opacity: u > 0.93 ? (1 - u) / 0.07 : 1,
      transform: [{ translateX: from.x + (to.x - from.x) * u - 52 }, { translateY: from.y + (to.y - from.y) * u - Math.sin(Math.PI * u) * arc - 52 }, { rotate: `${spin * Math.sin(Math.PI * u)}deg` }, { scale: 1.12 - 0.66 * u * u }],
    };
  });
  return (
    <Animated.View style={[s.fly, a]}>
      <Image source={KEEP[flight.keep][t.room]} style={s.pic} contentFit="contain" cachePolicy="memory" />
    </Animated.View>
  );
}

const s = StyleSheet.create({ fly: { position: 'absolute', left: 0, top: 0, width: 104, height: 104, pointerEvents: 'none' }, pic: { width: 104, height: 104 } });
