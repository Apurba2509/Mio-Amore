/**
 * The screen stays on while there is something to see that nobody touches: the last minutes of the year,
 * or a table where the other one is just thinking. Most phones go dark after thirty seconds, and the
 * countdown has sixty.
 */
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect, useId } from 'react';

export function useStayOn(on: boolean) {
  const id = useId();
  useEffect(() => {
    if (!on) return;
    // Where it does not work, the screen goes dark as always. Nothing else depends on it.
    activateKeepAwakeAsync(id).catch(() => {});
    return () => void deactivateKeepAwake(id).catch(() => {});
  }, [id, on]);
}
