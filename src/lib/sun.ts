/** When the sun comes up and goes down where this phone is. */
export interface SunTimes {
  /** Hours after local midnight. */
  rise: number;
  set: number;
}

const DEFAULT: SunTimes = { rise: 6, set: 18 };

/** Standard sunrise equation, accurate to a few minutes, which is plenty. */
export function sunTimes(date: Date, lat: number, lng: number): SunTimes {
  const rad = Math.PI / 180;
  const start = Date.UTC(date.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - start) / 86400000);
  const g = ((2 * Math.PI) / 365) * (dayOfYear - 1);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g);
  const cos = Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(decl)) - Math.tan(lat * rad) * Math.tan(decl);
  if (cos > 1 || cos < -1) return DEFAULT; // polar day or night: just use normal hours
  const ha = Math.acos(cos) / rad;
  const offset = -date.getTimezoneOffset();
  return { rise: (720 - 4 * (lng + ha) - eq + offset) / 60, set: (720 - 4 * (lng - ha) - eq + offset) / 60 };
}

let here = DEFAULT;
/** Sunrise and sunset here, or six and six until we know where here is. */
export const getSun = () => here;
export const placeSun = (lat: number, lng: number) => {
  here = sunTimes(new Date(), lat, lng);
};
