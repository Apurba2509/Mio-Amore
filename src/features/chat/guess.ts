/**
 * The list has to know how long its page is before everything on it has been drawn. It takes 200 points for
 * whatever it has not measured yet, and never thinks again about what lies further up. A chat opens at its
 * end. So whoever scrolled up met messages that were 200 points tall until the moment they came into sight, and
 * 43 after that, one after the other, and the page went up and down under their finger, or was empty.
 *
 * We know our own paper quite well. The name under which a row goes (`kindOf`) ends with its height, "text|67",
 * and here the list learns to read that. As soon as it has measured one of that name, it goes by that instead.
 *
 * This reaches into the library. A test (tests/unit/chat.test.ts) says so if it does not find there any more what
 * it needs. Without it everything still works, only not as calmly.
 */
import { RVLayoutManager } from '@shopify/flash-list/dist/recyclerview/layout-managers/LayoutManager';

/** What it takes if it has nothing to go by. */
const NOTHING = 200;
interface Inside {
  getItemType?: (index: number) => string | number;
  getEstimatedHeight?: (index: number) => number;
}
const list = RVLayoutManager?.prototype as unknown as Inside | undefined;
const own = list?.getEstimatedHeight;
if (list && own) {
  list.getEstimatedHeight = function (this: Inside, index: number) {
    const measured = own.call(this, index);
    if (measured !== NOTHING) return measured;
    const name = String(this.getItemType?.(index) ?? '');
    return Number(name.slice(name.lastIndexOf('|') + 1)) || measured;
  };
}
