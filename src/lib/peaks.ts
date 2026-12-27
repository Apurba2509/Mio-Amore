/** Any number of loudness readings to `n` of them, the loudest in each stretch. */
export function smooth(levels: readonly number[], n: number): number[] {
  if (!levels.length) return Array(n).fill(8) as number[];
  return Array.from({ length: n }, (_, i) => {
    const a = Math.floor((i * levels.length) / n);
    const b = Math.max(a + 1, Math.floor(((i + 1) * levels.length) / n));
    return Math.max(...levels.slice(a, b));
  });
}
export const mmss = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
