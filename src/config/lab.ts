/** Design pages (/lab/…) and /?h=17.2 work while building, or in a build made with EXPO_PUBLIC_LAB=1. Never in the real app. */
export const LAB = __DEV__ || process.env.EXPO_PUBLIC_LAB === '1';
