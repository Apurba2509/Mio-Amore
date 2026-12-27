/** How someone's otter is dressed. Plain data, safe to store and send. */
export const COAT_NAMES = ['cocoa', 'honey', 'milk', 'chestnut', 'espresso', 'slate', 'rose', 'sky'] as const;
export const WEAR_NAMES = ['none', 'bow', 'scarf', 'flower', 'daisies', 'sunhat', 'beret', 'sailor', 'hearts', 'specs', 'headphones', 'gelato'] as const;
export const DYE_NAMES = ['cherry', 'blush', 'butter', 'basil', 'marina', 'ink'] as const;
export type Coat = (typeof COAT_NAMES)[number];
export type Wear = (typeof WEAR_NAMES)[number];
export type Dye = (typeof DYE_NAMES)[number];
export interface Look {
  coat: Coat;
  wear: Wear;
  dye: Dye;
}

/**
 * A photo of somebody, cut to the shape of a passport photo and small enough to lie inside a page:
 * no second download, and it is there without a connection. `out`: other couples may see it on the square.
 */
export interface Pic {
  big: string;
  small: string;
  out?: boolean;
}
/** A look the way other couples see it. `face` only if that person wants it there. */
export interface PublicLook extends Look {
  by?: string;
  face?: string;
}

/** What the square gets to see of somebody. The photo only leaves our own space if its owner said so. */
export const inPublic = (by: string, look: Look, face?: Pic): PublicLook => ({ ...look, by, ...(face?.out ? { face: face.small } : {}) });

/** What goes well with each wool, until somebody chooses for themselves. It is also their ink in the marbled paper. */
export const SUITS: Record<Coat, Dye> = { cocoa: 'marina', honey: 'cherry', milk: 'blush', chestnut: 'basil', espresso: 'butter', slate: 'ink', rose: 'cherry', sky: 'butter' };

/** Until they have dressed themselves. */
export const DEFAULT_ME: Look = { coat: 'cocoa', wear: 'none', dye: 'marina' };
export const DEFAULT_THEM: Look = { coat: 'honey', wear: 'bow', dye: 'cherry' };
