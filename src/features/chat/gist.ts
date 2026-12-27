/** A message in one line: for the quote above an answer, the slip on top, and notifications. */
import type { Doc } from '@/data/types';

export function gist(m?: Doc<'msg'>): string {
  if (!m) return 'Something that is gone';
  switch (m.d.t) {
    case 'text': return m.d.text ?? '';
    case 'photo': return m.d.text ? `Photo: ${m.d.text}` : 'A photo';
    case 'voice': return 'A voice note';
    case 'sticker': return 'A sticker';
    case 'doodle': return 'A drawing';
    case 'note': return 'A folded note';
  }
}
