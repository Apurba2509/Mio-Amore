/** What there is to play, what there is to draw, and what there is to know about each other. */
export type GameId = 'quilt' | 'four' | 'pairs' | 'draw' | 'know';
export const GAMES: { id: GameId; name: string; line: string }[] = [
  { id: 'quilt', name: 'The quilt', line: 'Sew round a patch and it is yours.' },
  { id: 'four', name: 'Pompoms', line: 'Four in a row. The oldest quarrel there is.' },
  { id: 'draw', name: 'What is it?', line: 'One of you draws, the other one guesses.' },
  { id: 'pairs', name: 'Faces', line: 'Find the two that pull the same face.' },
  { id: 'know', name: 'Do you know me?', line: 'Seven questions, asked twice.' },
];
export const gameOf = (id: string) => GAMES.find((g) => g.id === id);

/** Things anybody can draw with one finger. Append only: games in progress point at them by place. */
export const WORDS = [
  'umbrella', 'lighthouse', 'pizza', 'cactus', 'bicycle', 'ice cream', 'snail', 'rainbow', 'teapot', 'glasses', 'kite', 'mushroom', 'penguin', 'guitar', 'candle', 'octopus', 'sandcastle', 'moon', 'ladder', 'butterfly',
  'fish', 'train', 'volcano', 'owl', 'birthday cake', 'key', 'crab', 'tent', 'spider', 'balloon', 'elephant', 'camera', 'flower', 'pirate', 'snowman', 'shoe', 'whale', 'cloud', 'ring', 'banana',
  'scissors', 'bed', 'hedgehog', 'rocket', 'crown', 'clock', 'cup of tea', 'dragon', 'island', 'letter', 'sock', 'bridge', 'giraffe', 'sun', 'cheese', 'anchor', 'violin', 'turtle', 'window', 'ghost',
  'popcorn', 'pineapple', 'boat', 'bee', 'watermelon', 'mermaid', 'suitcase', 'fire', 'telephone', 'dinosaur', 'heart', 'tree', 'mango', 'elevator', 'traffic light', 'rain', 'mountain', 'kiss', 'pillow', 'noodles',
  'peacock', 'autorickshaw', 'samosa', 'helicopter', 'toothbrush', 'swing', 'robot', 'violet', 'football', 'map', 'treasure', 'zebra', 'hammock', 'lemon', 'sleeping cat', 'handshake', 'snake', 'angel', 'lamp', 'book',
] as const;

/** This or that. Said for yourself, and guessed for the other. Append only. */
export const EITHER: [string, string][] = [
  ['Sea', 'Mountains'], ['Sweet', 'Salty'], ['Early', 'Late'], ['Call', 'Text'], ['Tea', 'Coffee'], ['Window seat', 'Aisle seat'], ['Cook', 'Order in'], ['Plan it', 'See what happens'], ['Cat', 'Dog'], ['Film at home', 'Film at the cinema'],
  ['Dance', 'Watch others dance'], ['Rain', 'Sunshine'], ['City', 'Village'], ['Big party', 'Four friends'], ['First kiss', 'Last kiss'], ['Say sorry first', 'Wait a little'], ['Spicy', 'Mild'], ['Train', 'Plane'], ['Book', 'Series'], ['Hold hands', 'Arm around'],
  ['Shower', 'Bath'], ['Gift you can touch', 'A day together'], ['Sing', 'Hum'], ['Left side of the bed', 'Right side'], ['Past', 'Future'], ['Tidy', 'Cosy chaos'], ['Gold', 'Silver'], ['Summer', 'Winter'], ['Talk it out', 'Sleep on it'], ['Chocolate', 'Fruit'],
  ['Selfie', 'Somebody else takes it'], ['Drive', 'Be driven'], ['Beach at noon', 'Beach at night'], ['Karaoke', 'Quiz night'], ['Write a letter', 'Say it out loud'], ['Money', 'Time'], ['Breakfast', 'Dinner'], ['Lead', 'Follow'], ['Old song', 'New song'], ['Umbrella', 'Get wet'],
  ['Street food', 'White tablecloth'], ['Cry at films', 'Never'], ['Pancakes', 'Eggs'], ['Museum', 'Market'], ['Tent', 'Hotel'], ['Whisper', 'Laugh loudly'], ['One big bed', 'Own blanket'], ['Know the ending', 'Never tell me'], ['Paint the walls', 'Leave them white'], ['Stay', 'Go'],
];
