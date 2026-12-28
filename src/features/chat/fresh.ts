/**
 * Which messages have only just come to this phone, by its own clock. Those float in, the others simply lie
 * there. It used to be judged by the time they were written: with a slow connection, or a clock that is two
 * seconds off, some floated in and others popped up, as if by chance.
 */
import { store } from '@/data';
import type { AnyDoc } from '@/data/types';

const NEW = 1500;
/** After a while without a signal they come by the dozen. They were said long ago. */
const MANY = 3;
/** Changed much later than it was written: an old one, and not a new one. */
const OLD = 60_000;

const came = new Map<string, number>();
export function bear(id: string) {
  if (!came.has(id)) came.set(id, Date.now());
}
/** Came while the app was open. That stays true. */
export const wasBorn = (id: string) => came.has(id);
export const isNew = (id: string) => Date.now() - (came.get(id) ?? 0) < NEW;

const hear = (docs: AnyDoc[]) => {
  const said = docs.filter((d) => d.k === 'msg' && !d.gone && d.up - d.at < OLD);
  if (said.length <= MANY) said.forEach((d) => bear(d.id));
};
store.onRemote(hear);
store.onLocal((d) => hear([d]));
