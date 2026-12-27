import { useEffect, useRef, useState } from 'react';

import type { Place } from '@/lib/ways';

/** Positions arrive every few seconds. In between, an otter walks, it does not jump. */
export function useGlide(to: Place | undefined, ms = 1100): Place | undefined {
  const [now, setNow] = useState(to);
  const at = useRef(to);
  useEffect(() => {
    if (!to) return setNow((at.current = undefined));
    const from = at.current;
    // The first one, and big leaps after a pause, are simply there.
    if (!from || Math.abs(from.lat - to.lat) + Math.abs(from.lng - to.lng) > 0.02) return setNow((at.current = to));
    if (from.lat === to.lat && from.lng === to.lng) return;
    const t0 = Date.now();
    let id = 0;
    const step = () => {
      const u = Math.min(1, (Date.now() - t0) / ms);
      const k = u * u * (3 - 2 * u);
      setNow((at.current = { lat: from.lat + (to.lat - from.lat) * k, lng: from.lng + (to.lng - from.lng) * k }));
      if (u < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [ms, to]);
  return now;
}
