/** The twin of `Held.tsx` for browsers. No keyboard pushes there, and the page scrolls by itself. The same rule: at its end it stays there, anywhere else it stays where it is. */
import { type ComponentRef, type Ref, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, type ScrollViewProps } from 'react-native';

import type { Held, Holding } from './holds';

type Box = ComponentRef<typeof ScrollView>;
const NEAR = 30;
const FAR = 260;

export function useHeld({ room: first, onLow, onStuck }: Holding): Held {
  const now = useRef({ y: 0, page: 0, size: 0, room: first, stuck: true, low: true, ready: false, still: 0 });
  const box = useRef<Box>(null);
  const cover = useRef<(h: number) => void>(undefined);
  const tell = useRef({ onLow, onStuck });
  useEffect(() => {
    tell.current = { onLow, onStuck };
  }, [onLow, onStuck]);
  return useMemo<Held>(() => {
    const k = now.current;
    const stick = (stuck: boolean) => {
      if (stuck !== k.stuck) tell.current.onStuck((k.stuck = stuck));
      const low = stuck || k.size - k.y - k.page < FAR;
      if (low !== k.low) tell.current.onLow((k.low = low));
    };
    const look = () => stick(k.size - k.y - k.page <= NEAR);
    const down = (softly = true) => {
      // While it is on its way there, being somewhere else means nothing.
      k.still = Date.now() + (softly ? 700 : 100);
      stick(true);
      box.current?.scrollToEnd({ animated: softly });
    };
    return {
      Scroll: function HeldPage({ ref, onScroll, onLayout, onContentSizeChange, contentContainerStyle, ...p }: ScrollViewProps & { ref?: Ref<Box> }) {
        const [room, setRoom] = useState(k.room);
        useEffect(() => {
          cover.current = setRoom;
        }, []);
        const both = useCallback((it: Box | null) => {
          box.current = it;
          if (typeof ref === 'function') ref(it);
          else if (ref) ref.current = it;
        }, [ref]);
        return (
          <ScrollView
            scrollEventThrottle={16}
            {...p}
            ref={both}
            contentContainerStyle={[contentContainerStyle, { paddingBottom: room }]}
            onLayout={(e) => {
              k.page = e.nativeEvent.layout.height;
              onLayout?.(e);
              if (k.ready && k.stuck) down(false);
            }}
            onContentSizeChange={(w, h) => {
              k.size = h;
              onContentSizeChange?.(w, h);
              if (k.ready && k.stuck) down(false);
            }}
            onScroll={(e) => {
              k.y = e.nativeEvent.contentOffset.y;
              onScroll?.(e);
              if (k.ready && Date.now() > k.still) look();
            }}
          />
        );
      } as Held['Scroll'],
      begin: () => {
        k.ready = true;
        down(false);
      },
      down,
      leave: () => {
        k.still = Date.now() + 700;
        stick(false);
      },
      look,
      hold: () => {
        if (k.ready && k.stuck) down(false);
      },
      expect: () => {},
      cover: (h) => cover.current?.((k.room = h)),
    };
  }, []);
}
