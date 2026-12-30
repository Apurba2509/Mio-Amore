/** Which pages the show has. A page that would be empty is not in it. */
import type { Someone } from '@/data';
import { DYE_NAMES } from '@/data/look';
import type { Year } from '@/lib/year';

import { Cover, Days, First, Messages } from './scenes1';
import { Kisses, Night, Photos, TheWord } from './scenes2';
import { Finale, Games, Moods, Poster, Small } from './scenes3';
import type { Page } from './Show';

const CREAM = '#FFF6E6';

export function pagesOf({ year, y, me, them, dyes, over, wrote, onClose }: { year: number; /** Not there yet: then there is only the cover. */ y?: Year; me: Someone; them: Someone; dyes: [string, string]; /** The year is over. */ over: boolean; /** My letter for midnight is sealed already. */ wrote: boolean; onClose: () => void }): Page[] {
  const cover: Page = { key: 'cover', secs: 0, bg: '#152B3C', ink: CREAM, scene: (p) => <Cover {...p} year={year} names={`${me.name} & ${them.name}`} inside="#F0C566" ready={!!y} /> };
  if (!y) return [cover];
  const total = y.messages[0] + y.messages[1];
  const [a, b] = [DYE_NAMES.indexOf(me.look.dye), DYE_NAMES.indexOf(them.look.dye)];
  const shoots: [number, number] = [a, a === b ? (a === 0 ? 4 : 0) : b];
  const out: (Page | false)[] = [
    cover,
    { key: 'days', secs: 8, bg: '#F0C566', ink: '#4A2A0C', under: true, scene: (p) => <Days {...p} y={y} /> },
    !!y.first && { key: 'first', secs: y.reply ? 10.5 : 8.5, bg: '#F8EFDD', ink: '#3A1A1C', scene: (p) => <First {...p} first={y.first!} reply={y.reply} began={!!y.began} me={me} them={them} /> },
    total > 0 && { key: 'messages', secs: 8.5, bg: '#2C6B82', ink: CREAM, from: 'below', scene: (p) => <Messages {...p} y={y} me={me} them={them} dyes={dyes} /> },
    y.late > 0 && { key: 'night', secs: 8, bg: '#14243B', ink: CREAM, from: 'above', scene: (p) => <Night {...p} y={y} /> },
    !!y.word && { key: 'word', secs: 8, bg: '#B0223C', ink: CREAM, scene: (p) => <TheWord {...p} y={y} them={them} /> },
    Object.keys(y.touches).length > 0 && { key: 'kisses', secs: 9, bg: '#F6C3B5', ink: '#6A1B2A', from: 'below', scene: (p) => <Kisses {...p} y={y} me={me} them={them} /> },
    y.photos.length > 0 && { key: 'photos', secs: 8.5, bg: '#AFC19A', ink: '#22331B', scene: (p) => <Photos {...p} y={y} /> },
    y.games.n > 0 && { key: 'games', secs: 8.5, bg: '#EBA761', ink: '#43200A', from: 'below', scene: (p) => <Games {...p} y={y} me={me} them={them} dyes={dyes} /> },
    y.moods.some((m) => !!m) && { key: 'moods', secs: 8, bg: '#2C5B4C', ink: CREAM, scene: (p) => <Moods {...p} y={y} me={me} them={them} /> },
    y.letters[0] + y.letters[1] + y.answers + y.wishes > 0 && { key: 'small', secs: 7.5, bg: '#B7D2DB', ink: '#1C3F50', scene: (p) => <Small {...p} y={y} /> },
    { key: 'finale', secs: 13, bg: '#0B1C2B', ink: CREAM, from: 'above', scene: (p) => <Finale {...p} y={y} me={me} them={them} shoots={shoots} over={over} wrote={wrote} /> },
    { key: 'poster', secs: 0, bg: '#F0DEC8', ink: '#3A1A1C', scene: (p) => <Poster {...p} y={y} me={me} them={them} onClose={onClose} until={over ? undefined : 'Counted until today. Until midnight on the 31st it goes on counting.'} /> },
  ];
  return out.filter((x): x is Page => !!x);
}
