import Constants from 'expo-constants';

/** Of this app, as in app.config.ts. The other phone hears it too (`v` in data/live.ts). */
export const VERSION = Constants.expoConfig?.version ?? '1';
