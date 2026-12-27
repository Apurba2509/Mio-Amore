import brand from '#/brand.json';

/** The one place the app's name lives. Change brand.json and rebuild. */
export const BRAND = brand;

/** What we call the other person until they join and we know their name. */
export const AMORE = brand.partnerFallback;
/** The paper of the opening picture, the same as in the native build. */
export const SPLASH = brand.splash;
