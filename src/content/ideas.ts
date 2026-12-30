/**
 * What the two of you could do. Each of you goes through the cards alone, and only what you both want
 * is ever told. Append only: what somebody has said refers to the place in this list.
 *
 * `far`: also works if there is a border, or half a country, between you.
 */
export interface Idea {
  title: string;
  line: string;
  far?: 1;
}
export const IDEAS: Idea[] = [
  { title: 'Street food, until one gives up', line: 'Whoever stops first pays for the tea.' },
  { title: 'Cook the same thing', line: 'Same recipe, two kitchens, one judge each.', far: 1 },
  { title: 'Watch the sun come up', line: 'Somewhere high. Bring something hot in a flask.' },
  { title: 'A film, and we start it together', line: 'Three, two, one, play. Comments are allowed.', far: 1 },
  { title: 'Walk without a map', line: 'Left, right, left, right, until we are lost.' },
  { title: 'Read to each other', line: 'One chapter each, until somebody falls asleep.', far: 1 },
  { title: 'The last train, just to ride it', line: 'Out to the end of the line and back.' },
  { title: 'Draw each other', line: 'No talent needed. Nobody may laugh before the end.' },
  { title: 'A day without phones', line: 'After this card, obviously.' },
  { title: 'Learn one dance', line: 'In the kitchen. Nobody is watching.' },
  { title: 'Go to the market with one note', line: 'And cook whatever it buys.' },
  { title: 'Show me your street', line: 'You walk, I look, and you tell me who lives where.', far: 1 },
  { title: 'Fly a kite', line: 'From a roof, if somebody has one.' },
  { title: 'A picnic on the floor', line: 'For when it rains. Blanket, candles, no chairs.' },
  { title: 'Write down the next ten years', line: 'Each alone, then swap the paper.', far: 1 },
  { title: 'Rain, and no umbrella', line: 'On purpose this time.' },
  { title: 'Old photos, the bad ones', line: 'Terrible haircuts first.', far: 1 },
  { title: 'Eat somewhere we cannot pronounce', line: 'You order for me, I order for you.' },
  { title: 'Plant something', line: 'And give it a name. It has to survive until the summer.' },
  { title: 'Sing the whole way', line: 'One long drive, one playlist, no skipping.' },
  { title: 'Call until one falls asleep', line: 'Nobody hangs up.', far: 1 },
  { title: 'Swap errands for a day', line: 'Yours are mine, mine are yours. No complaining.' },
  { title: 'A museum, very fast', line: 'Ten minutes. Then each tells what they would steal.' },
  { title: 'Send me something by post', line: 'A real parcel. Nothing that cost much.', far: 1 },
  { title: 'Swim somewhere that is not a pool', line: 'Cold is no excuse.' },
  { title: 'Bake a cake for no reason', line: 'And write something silly on it.' },
  { title: 'Count shooting stars', line: 'Two blankets, one hill, no clouds please.' },
  { title: 'Dress up and go nowhere', line: 'Best clothes, own table, slow music.', far: 1 },
  { title: 'Tea at every corner', line: 'One street, five stalls, and a verdict.' },
  { title: 'Build a tent in the room', line: 'With every blanket there is.' },
  { title: 'Draw our future house', line: 'Each draws a plan. Then we argue about the kitchen.', far: 1 },
  { title: 'A boat, any boat', line: 'With oars, with pedals, or the ferry.' },
  { title: 'Breakfast for dinner', line: 'In pyjamas, of course.', far: 1 },
  { title: 'Teach me something you can do', line: 'One hour. Then we swap.', far: 1 },
  { title: 'Take the first bus', line: 'Whichever it is. And get off where it looks nice.' },
  { title: 'A song for each month', line: 'Twelve songs that were us this year.', far: 1 },
  { title: 'Find the best ice cream in town', line: 'Science takes many tries.' },
  { title: 'Visit where you grew up', line: 'The school, the shop, the wall you fell off.' },
  { title: 'Play cards for the washing up', line: 'Best of five. The loser gets the sponge.' },
  { title: 'Meet halfway', line: 'You start, I start, and we see where that is.' },
  { title: 'A jigsaw with far too many pieces', line: 'It stays on the table until it is done.' },
  { title: 'Look at houses we cannot afford', line: 'And decide who gets the big room.', far: 1 },
  { title: 'Film a very short comedy', line: 'One minute, no budget, lots of falling over.' },
  { title: 'A night at the fair', line: 'Win me something ugly.' },
  { title: 'Learn ten words of a new language', line: 'And use them all day long.', far: 1 },
  { title: 'Feed somebody else’s dog', line: 'Ask first.' },
  { title: 'Climb something', line: 'Stairs count.' },
  { title: 'Write each other’s to-do list', line: 'Only nice things may be on it.', far: 1 },
  { title: 'Karaoke for two', line: 'At home, where nobody can prove it.', far: 1 },
  { title: 'Ride bicycles somewhere flat', line: 'And stop at everything that sells food.' },
  { title: 'Ask our parents how they met', line: 'And write it down.', far: 1 },
  { title: 'A bonfire', line: 'Something on a stick, something in a cup.' },
  { title: 'Recreate our first photo', line: 'Same place, same faces, if possible the same shirt.' },
  { title: 'Do absolutely nothing', line: 'A whole afternoon. It is an art.', far: 1 },
];

/**
 * In which order the cards lie for somebody. Both of you get the same pile, so there is soon something
 * you both want. What the other one has said yes to comes a little earlier, and nobody says so.
 */
export function pile(order: readonly number[], mine: { yes: readonly number[]; no: readonly number[] }, theirs: { yes: readonly number[] }): number[] {
  const seen = new Set([...mine.yes, ...mine.no]);
  const left = order.filter((i) => !seen.has(i));
  const wanted = left.filter((i) => theirs.yes.includes(i));
  const other = left.filter((i) => !theirs.yes.includes(i));
  // After two or three others, never two in a row: that would give it away.
  const out: number[] = [];
  let [since, gap] = [0, 2];
  for (const i of other) {
    out.push(i);
    if (++since < gap || !wanted.length) continue;
    out.push(wanted.shift()!);
    [since, gap] = [0, 5 - gap];
  }
  return [...out, ...wanted];
}
/** What both of you want, in the order of the list. */
export const both = (a: { yes: readonly number[] } | undefined, b: { yes: readonly number[] } | undefined) => (a && b ? a.yes.filter((i) => b.yes.includes(i)) : []);
