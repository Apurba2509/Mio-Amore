/**
 * Opens a page once, however often somebody taps. A phone that is still thinking hears three taps in the same
 * moment, and used to lay three chats on top of each other, or to start three games.
 */
import { type Href, router } from 'expo-router';

/** Nobody goes back and opens the same page again in this time. */
const AGAIN = 900;
let last = '';
let at = 0;

/** `to` may be worked out only when it is needed, if that already does something. Then it needs a `name`. */
export function enter(to: Href | (() => Href), name = String(to)) {
  const now = Date.now();
  if (name === last && now - at < AGAIN) return;
  last = name;
  at = now;
  router.push(typeof to === 'function' ? to() : to);
}
