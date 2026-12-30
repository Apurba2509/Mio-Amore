/** Versions are three numbers. "1.1" and "1.1.0" are the same. Pure, tested. */

/** Is `a` older than `b`? Whoever does not say which one they have, has one from before phones told each other. */
export function older(a: string | undefined, b: string): boolean {
  if (!a) return true;
  const x = a.split('.');
  const y = b.split('.');
  for (let i = 0; i < 3; i++) {
    const d = (Number.parseInt(x[i] ?? '0', 10) || 0) - (Number.parseInt(y[i] ?? '0', 10) || 0);
    if (d) return d < 0;
  }
  return false;
}
