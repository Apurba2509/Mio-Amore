/** There is only ever one page with the chat, wherever one comes from. */
import { type Href, router } from 'expo-router';

import { enter } from '@/lib/enter';

export const warm = {
  /**
   * The chat gets ready while somebody still looks at the sea (`router.prefetch`), so that it opens at once.
   * But whoever is in it before that already has a page. A second one would live on behind it, hear every
   * message as well, and draw everything twice.
   */
  up: false,
  /** How many chats have been opened and not left yet. */
  open: 0,
};

/** If it lies further down, whatever lies on it is put away. */
export const toChat = (to: Href = '/chat') => (warm.open ? router.dismissTo(to) : enter(to));
