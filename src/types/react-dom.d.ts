/** Only used by the browser version of the map. */
declare module 'react-dom' {
  import type { ReactNode, ReactPortal } from 'react';
  export function createPortal(children: ReactNode, container: Element, key?: string): ReactPortal;
}
