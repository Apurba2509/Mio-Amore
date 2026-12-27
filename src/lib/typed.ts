/**
 * What stands in a text field, told by somebody who is always a little late.
 *
 * The phone keeps the text, and we only hear about it. Now and then we write into the field
 * ourselves, mostly to empty it after something was sent. If another letter has been typed in the
 * meantime, the phone throws ours away: it knows better. So we remember what may still lie there.
 * Whoever types on top of it is already at the next word, and we write once more.
 *
 * All times are those of the finger, not of the moment we hear of it (`event.timeStamp`).
 */
export type Typed = {
  /** What should stand there. */
  now: string;
  /** What the phone told us last. */
  raw: string;
  /** What may lie there instead of what we wrote, for as long as ours may not have arrived. */
  under?: { old: string[]; ours: string };
  /** When ours went out. Nothing while it still waits for the page to be drawn. */
  sent?: number;
};

/** So long ours is on its way at most. Nobody types a whole word in that time. */
const WAY = 150;

/** What of the old text a new one begins with. Nothing once ours has arrived. */
function below(k: Typed, stands: string, at: number) {
  if (!k.under || (k.sent !== undefined && at > k.sent + WAY)) return undefined;
  return k.under.old.filter((x) => stands.startsWith(x)).sort((a, b) => b.length - a.length)[0];
}

/** The word that was meant when they pressed Enter. */
export function meant(k: Typed, stands: string, at: number) {
  const old = stands === k.now ? undefined : below(k, stands, at);
  return old === undefined ? stands : k.under!.ours + stands.slice(old.length);
}

/** Somebody typed. `true` if we have to write once more, because ours came too late. */
export function heard(k: Typed, stands: string, at: number) {
  let old = below(k, stands, at);
  if (old !== undefined) {
    const { raw, now, sent } = k;
    // The phone only speaks up when something has changed. The very same text again was typed again,
    // unless they had been further already and took something back.
    if (stands === old && !(raw.startsWith(old) && raw.length > old.length)) old = undefined;
    // Ours has arrived after all, and they went on from there.
    else if (now && sent !== undefined && at >= sent && stands !== old && stands.startsWith(now) && !(raw.length > now.length && stands.startsWith(raw))) old = undefined;
  }
  const text = old === undefined ? stands : k.under!.ours + stands.slice(old.length);
  if (old === undefined) k.under = undefined;
  k.raw = stands;
  k.now = text;
  k.sent = undefined;
  return text !== stands;
}

/** We write into the field ourselves. `stands`: what stood there when they pressed Enter, if that is how it came. */
export function wrote(k: Typed, ours: string, stands = k.raw) {
  // What we had written before may have arrived since then, or not.
  k.under = { old: stands === k.now ? [stands] : [stands, k.now], ours };
  k.raw = stands;
  k.now = ours;
  k.sent = undefined;
}
