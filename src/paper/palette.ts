/**
 * The colours. By day the app is cotton paper on a table by the window. Once
 * the lamps come on it becomes a black-page photo album read by candlelight.
 * Every pair of ink and paper here is checked by tests/unit/readable.test.ts.
 */
export interface Card {
  /** The card itself, the ink that reads on it, and a deeper shade for lines. */
  bg: string;
  ink: string;
  line: string;
}
export interface Palette {
  night: boolean;
  room: 'day' | 'night';
  ground: string;
  ink: string;
  soft: string;
  faint: string;
  line: string;
  cherry: string;
  cherryDeep: string;
  onCherry: string;
  thread: string;
  photo: string;
  /** Blue ink: they have read it. */
  read: string;
  cream: Card;
  blush: Card;
  butter: Card;
  sage: Card;
  marina: Card;
  /** Shadow colour, as r,g,b. */
  shade: string;
}
export type CardName = 'cream' | 'blush' | 'butter' | 'sage' | 'marina';

const cotton: Palette = {
  night: false, room: 'day', ground: '#F7EEE2',
  ink: '#2F1B1B', soft: '#6A4A44', faint: '#94766B', line: '#E2CFBB', cherry: '#B0223C', cherryDeep: '#7E1429', onCherry: '#FFF3E2', thread: '#C2374F', photo: '#FFFDF7', read: '#1B78BD',
  cream: { bg: '#FFFAF0', ink: '#2F1B1B', line: '#E8D8C2' }, blush: { bg: '#F2CDC2', ink: '#5E2226', line: '#DFA99D' }, butter: { bg: '#F3D99A', ink: '#573A0E', line: '#DDBB6C' }, sage: { bg: '#C8D3B0', ink: '#2F3F22', line: '#A6B588' }, marina: { bg: '#B7D2DB', ink: '#1C3F50', line: '#8FB4C1' },
  shade: '74,36,24',
};
const album: Palette = {
  night: true, room: 'night', ground: '#211718',
  ink: '#F7E8D4', soft: '#D2B9A2', faint: '#A38A7A', line: '#43302E', cherry: '#C9364F', cherryDeep: '#8E2036', onCherry: '#FFF3E2', thread: '#D4566A', photo: '#F3E8D6', read: '#6DB9F2',
  cream: { bg: '#EFE1CB', ink: '#2F1B1B', line: '#CDB99E' }, blush: { bg: '#7A3F40', ink: '#FFE6DA', line: '#9A5A58' }, butter: { bg: '#8A6426', ink: '#FFF0CE', line: '#A98341' }, sage: { bg: '#55633F', ink: '#F0F3DC', line: '#74835A' }, marina: { bg: '#2F5363', ink: '#DFF0F4', line: '#4C7485' },
  shade: '0,0,0',
};

export const PAPERS = { day: cotton, night: album };
