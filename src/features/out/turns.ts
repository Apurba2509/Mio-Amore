/** When a widget turns its page: at midnight, because the day is another one, and when the light in the bay changes. Pure. */
export type Moment = 'dawn' | 'day' | 'dusk' | 'night';
export interface Sun {
  /** Hours of the day, 6.5 is half past six. */
  rise: number;
  set: number;
}
export const momentOf = (hour: number, { rise, set }: Sun): Moment => (hour < rise - 0.6 || hour > set + 0.9 ? 'night' : hour < rise + 1.4 ? 'dawn' : hour > set - 1.4 ? 'dusk' : 'day');

const HOUR = 3_600_000;
/** The first moment of a day, `i` days from now. (dateOf in lib/dates is noon, on purpose. That is no use here.) */
export function startOf(now: number, i = 0): number {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + i).getTime();
}
export const hourAt = (at: number) => {
  const d = new Date(at);
  return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
};

/** Now, then every change of light today and tomorrow, then one picture a day, always by daylight. */
export function light(now: number, sun: Sun, days: number): { at: number; moment: Moment }[] {
  const { rise, set } = sun;
  const later: { at: number; moment: Moment }[] = [];
  for (let i = 0; i < days; i++) {
    const day = startOf(now, i);
    if (i > 1) later.push({ at: day, moment: 'day' });
    else for (const [h, moment] of [[0, 'night'], [rise - 0.6, 'dawn'], [rise + 1.4, 'day'], [set - 1.4, 'dusk'], [set + 0.9, 'night']] as const) later.push({ at: day + h * HOUR, moment });
  }
  return [{ at: now, moment: momentOf(hourAt(now), sun) }, ...later.filter((t) => t.at > now).sort((a, b) => a.at - b.at)];
}
