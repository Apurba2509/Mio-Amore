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

/** What goes well with each wool, until somebody chooses for themselves. It is also their ink in the marbled paper. */
export const SUITS: Record<Coat, Dye> = { cocoa: 'marina', honey: 'cherry', milk: 'blush', chestnut: 'basil', espresso: 'butter', slate: 'ink', rose: 'cherry', sky: 'butter' };

/** Until they have dressed themselves. */
export const DEFAULT_ME: Look = { coat: 'cocoa', wear: 'none', dye: 'marina' };
export const DEFAULT_THEM: Look = { coat: 'honey', wear: 'bow', dye: 'cherry' };
