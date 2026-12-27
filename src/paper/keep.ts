/** The keepsakes, photographed on paper by day and by candlelight. */
export const KEEP = {
  kiss: { day: require('#/assets/keep/kiss_day.webp'), night: require('#/assets/keep/kiss_night.webp') },
  hug: { day: require('#/assets/keep/hug_day.webp'), night: require('#/assets/keep/hug_night.webp') },
  miss: { day: require('#/assets/keep/miss_day.webp'), night: require('#/assets/keep/miss_night.webp') },
  proud: { day: require('#/assets/keep/proud_day.webp'), night: require('#/assets/keep/proud_night.webp') },
  poke: { day: require('#/assets/keep/poke_day.webp'), night: require('#/assets/keep/poke_night.webp') },
  tuck: { day: require('#/assets/keep/tuck_day.webp'), night: require('#/assets/keep/tuck_night.webp') },
  letter: { day: require('#/assets/keep/letter_day.webp'), night: require('#/assets/keep/letter_night.webp') },
  bottle: { day: require('#/assets/keep/bottle_day.webp'), night: require('#/assets/keep/bottle_night.webp') },
  tins: { day: require('#/assets/keep/tins_day.webp'), night: require('#/assets/keep/tins_night.webp') },
  camera: { day: require('#/assets/keep/camera_day.webp'), night: require('#/assets/keep/camera_night.webp') },
  cup: { day: require('#/assets/keep/cup_day.webp'), night: require('#/assets/keep/cup_night.webp') },
  fountain: { day: require('#/assets/keep/fountain_day.webp'), night: require('#/assets/keep/fountain_night.webp') },
  heart: { day: require('#/assets/keep/heart_day.webp'), night: require('#/assets/keep/heart_night.webp') },
} as const;
export type KeepName = keyof typeof KEEP;
