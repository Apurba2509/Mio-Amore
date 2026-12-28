/** What there is to play, what there is to draw, and what there is to know about each other. */
export type GameId = 'gelato' | 'word' | 'quilt' | 'four' | 'pairs' | 'draw' | 'know';
export interface Game {
  id: GameId;
  name: string;
  line: string;
  /** How it goes, in a few short sentences. `{them}` becomes the name of the other one. */
  how: string[];
}
export const GAMES: Game[] = [
  { id: 'gelato', name: 'One more scoop', line: 'Higher than the other one. Three cones each.', how: ['Tap, and the scoop falls. The straighter it lands, the calmer the pile.', 'You have three cones. Only your highest one counts.', 'The little flag shows how high {them} is.'] },
  { id: 'draw', name: 'What is it?', line: 'One of you draws, the other one guesses.', how: ['One draws, the other one guesses. No letters and no numbers in the picture!', 'Both here? Then you have 90 seconds, and two letters show up on the way. If {them} is away, the drawing waits.', 'Guess as often as you like. One word is a guess, a whole sentence is just talk.'] },
  { id: 'word', name: 'A word for you', line: 'Hide a word for each other. Six tries.', how: ['Hide a word for {them}. {them} hides one for you.', 'Find yours in six tries. Green is the right letter in the right place, yellow belongs somewhere else, grey is not in it.', 'Whoever needs fewer tries wins.'] },
  { id: 'quilt', name: 'The quilt', line: 'Sew round a patch and it is yours.', how: ['Take turns. Each time you sew one thread between two buttons.', 'Whoever sews the fourth side of a patch owns it, and sews once more.', 'Most patches win.'] },
  { id: 'four', name: 'Four in a row', line: 'Drop them in the glass. The oldest quarrel there is.', how: ['Take turns. Tap a glass and your wool falls in.', 'Four of yours in a row win: across, upright or slanting.'] },
  { id: 'pairs', name: 'Faces', line: 'Find the two that pull the same face.', how: ['Turn two cards. If the same otter pulls the same face twice, they are yours, and you go on.', 'If not, remember them well. It is {them}’s turn.', 'Most pairs win.'] },
  { id: 'know', name: 'Do you know me?', line: 'Seven questions, asked twice.', how: ['Seven times you choose between two things: once for yourself, and once as {them} would.', 'When you both have answered you see how well you know each other.'] },
];
export const gameOf = (id: string) => GAMES.find((g) => g.id === id);

/** What you can play for. The one who loses owes it, until it is paid. */
export const STAKES = ['a back rub', 'a big breakfast', 'the last slice', 'choosing the film', 'the dishes', 'one long hug', 'coffee for a week', 'a song, sung badly', 'a hoodie for a week', 'one wish', 'carrying the bags', 'the window seat'];

/** For whoever can not think of a word. Better ones only the two of you know. */
export const HIDE = ['KISS', 'GELATO', 'PYJAMA', 'SUNDAY', 'PIZZA', 'CUDDLE', 'SORRY', 'MOON', 'SECRET', 'COFFEE', 'NOODLE', 'BLANKET', 'HONEY', 'FERRY', 'PILLOW', 'RAIN'];

/**
 * What there is to draw: always one single word. One of each sort is offered, so there is always an easy one.
 * Read each new one once more for a second meaning, also in Bangla and Hindi, before it goes in here.
 */
export const WORDS = {
  easy: [
    'sun', 'moon', 'star', 'heart', 'house', 'tree', 'flower', 'fish', 'cat', 'dog', 'bird', 'boat', 'car', 'hat', 'cup', 'key', 'book', 'bed', 'eye', 'hand', 'egg', 'leaf', 'cloud', 'rain',
    'candle', 'balloon', 'banana', 'apple', 'mango', 'carrot', 'cake', 'pizza', 'ring', 'sock', 'shoe', 'kite', 'ladder', 'door', 'chair', 'table', 'clock', 'bottle', 'spoon', 'fork',
    'glasses', 'umbrella', 'ghost', 'snake', 'spider', 'snowman', 'bell', 'box', 'bus', 'bag', 'bread', 'brush', 'bucket', 'button', 'cap', 'cheese', 'circle', 'coin', 'cookie', 'comb',
    'cow', 'cupcake', 'diamond', 'ear', 'feather', 'fence', 'flag', 'fire', 'gift', 'glove', 'goat', 'grapes', 'grass', 'hammer', 'horse', 'ice', 'igloo', 'jar', 'jacket', 'kettle', 'lamp',
    'lemon', 'lock', 'map', 'mouse', 'mug', 'necklace', 'nest', 'nose', 'onion', 'orange', 'pan', 'parrot', 'pear', 'pen', 'pencil', 'piano', 'plane', 'plant', 'plate', 'pond', 'potato',
    'ribbon', 'river', 'road', 'roof', 'rope', 'ruler', 'sandal', 'sandwich', 'scarf', 'sheep', 'shell', 'shirt', 'smile', 'snow', 'soap', 'sofa', 'square', 'stairs', 'stone', 'strawberry',
    'sweater', 'sword', 'taxi', 'teeth', 'tiger', 'toast', 'tomato', 'towel', 'triangle', 'truck', 'tulip', 'vase', 'wall', 'wallet', 'watch', 'wave', 'wheel', 'window', 'wing', 'yoyo',
  ],
  medium: [
    'bicycle', 'butterfly', 'elephant', 'giraffe', 'penguin', 'octopus', 'turtle', 'whale', 'crab', 'snail', 'owl', 'duck', 'rabbit', 'lion', 'zebra', 'frog', 'dragon', 'mermaid', 'pirate',
    'robot', 'rocket', 'train', 'helicopter', 'tractor', 'anchor', 'lighthouse', 'bridge', 'castle', 'tent', 'island', 'mountain', 'volcano', 'waterfall', 'rainbow', 'campfire', 'guitar',
    'drum', 'violin', 'camera', 'telephone', 'television', 'teapot', 'toothbrush', 'scissors', 'crown', 'treasure', 'pillow', 'suitcase', 'pineapple', 'watermelon', 'mushroom', 'cactus',
    'popcorn', 'samosa', 'noodles', 'swing', 'football', 'sandcastle', 'hammock', 'letter', 'ambulance', 'ant', 'backpack', 'balcony', 'basket', 'bathtub', 'beach', 'bear', 'bee',
    'beehive', 'binoculars', 'blanket', 'bookshelf', 'broom', 'bulb', 'camel', 'calendar', 'carpet', 'caterpillar', 'chess', 'chimney', 'chocolate', 'coconut', 'cobweb', 'corn', 'cricket',
    'crocodile', 'curtain', 'deer', 'desk', 'dolphin', 'eagle', 'earring', 'envelope', 'farm', 'farmer', 'firefly', 'flamingo', 'fountain', 'fox', 'fridge', 'garden', 'goldfish',
    'hairbrush', 'harp', 'hippo', 'honey', 'iceberg', 'jellyfish', 'juice', 'kangaroo', 'keyboard', 'kitchen', 'koala', 'lake', 'lantern', 'laptop', 'ladybird', 'lobster', 'mask', 'medal',
    'motorbike', 'needle', 'newspaper', 'omelette', 'oven', 'palace', 'panda', 'passport', 'pigeon', 'playground', 'postcard', 'puzzle', 'pyramid', 'radio', 'raincoat', 'sailboat', 'sari',
    'seahorse', 'seagull', 'shark', 'skateboard', 'slipper', 'soup', 'squirrel', 'starfish', 'sunflower', 'sunglasses', 'swan', 'teacup', 'temple', 'tennis', 'ticket', 'toaster', 'torch',
    'tortoise', 'trumpet', 'tunnel', 'wardrobe', 'windmill', 'wolf',
  ],
  tricky: [
    'peacock', 'autorickshaw', 'hedgehog', 'dinosaur', 'unicorn', 'vampire', 'astronaut', 'wizard', 'chef', 'dentist', 'wedding', 'birthday', 'kiss', 'handshake', 'dance', 'dream',
    'thunder', 'tornado', 'shadow', 'mirror', 'magnet', 'microphone', 'headphones', 'parachute', 'submarine', 'escalator', 'elevator', 'skeleton', 'scarecrow', 'picnic', 'cinema', 'circus',
    'library', 'monsoon', 'honeymoon', 'goosebumps', 'telescope', 'compass', 'fireworks', 'jungle', 'desert', 'aquarium', 'photographer', 'hairdresser', 'traffic', 'sunrise', 'jealous',
    'dizzy', 'hungry', 'cold', 'acrobat', 'alarm', 'anniversary', 'applause', 'architect', 'argument', 'autumn', 'avalanche', 'bargain', 'barbecue', 'beard', 'bakery', 'breakfast', 'bubble',
    'carnival', 'champion', 'chameleon', 'clown', 'coffee', 'comet', 'concert', 'crowd', 'daydream', 'detective', 'diary', 'dictionary', 'disco', 'doctor', 'earthquake', 'echo', 'eclipse',
    'electricity', 'engagement', 'exam', 'explorer', 'fairy', 'farewell', 'fashion', 'festival', 'fever', 'firefighter', 'flood', 'fog', 'forest', 'fortune', 'freedom', 'friendship',
    'gardener', 'genie', 'giant', 'gossip', 'graduation', 'gravity', 'greenhouse', 'hiccup', 'hiking', 'holiday', 'homework', 'horizon', 'hurricane', 'invisible', 'invitation', 'journey',
    'judge', 'juggler', 'karaoke', 'labyrinth', 'laughter', 'laundry', 'lightning', 'lullaby', 'luggage', 'magician', 'makeup', 'market', 'meteor', 'midnight', 'mosquito', 'museum',
    'nightmare', 'ninja', 'orchestra', 'origami', 'painter', 'parade', 'passenger', 'pharmacy', 'pilot', 'planet', 'pollution', 'pottery', 'proposal', 'quicksand', 'recipe', 'referee',
    'robbery', 'romance', 'safari', 'sailor', 'scientist', 'secret', 'selfie', 'silence', 'snowball', 'souvenir', 'spaceship', 'spotlight', 'spring', 'storm', 'stranger', 'summer', 'sunset',
    'sunburn', 'surprise', 'swimmer', 'tailor', 'teacher', 'theatre', 'tightrope', 'toothache', 'tourist', 'trophy', 'twins', 'vacation', 'victory', 'whisper', 'whistle', 'winter', 'yawn',
    'yoga', 'zookeeper',
  ],
} as const;

/** This or that. Said for yourself, and guessed for the other. Append only. */
export const EITHER: [string, string][] = [
  ['Sea', 'Mountains'], ['Sweet', 'Salty'], ['Early', 'Late'], ['Call', 'Text'], ['Tea', 'Coffee'], ['Window seat', 'Aisle seat'], ['Cook', 'Order in'], ['Plan it', 'See what happens'], ['Cat', 'Dog'], ['Film at home', 'Film at the cinema'],
  ['Dance', 'Watch others dance'], ['Rain', 'Sunshine'], ['City', 'Village'], ['Big party', 'Four friends'], ['First kiss', 'Last kiss'], ['Say sorry first', 'Wait a little'], ['Spicy', 'Mild'], ['Train', 'Plane'], ['Book', 'Series'], ['Hold hands', 'Arm around'],
  ['Shower', 'Bath'], ['A gift to unwrap', 'A day together'], ['Sing', 'Hum'], ['Walk on the left', 'Walk on the right'], ['Past', 'Future'], ['Tidy', 'Cosy chaos'], ['Gold', 'Silver'], ['Summer', 'Winter'], ['Talk it out', 'Wait until tomorrow'], ['Chocolate', 'Fruit'],
  ['Selfie', 'Somebody else takes it'], ['Drive', 'Be driven'], ['Beach at noon', 'Beach at night'], ['Karaoke', 'Quiz night'], ['Write a letter', 'Say it out loud'], ['Money', 'Time'], ['Breakfast', 'Dinner'], ['Lead', 'Follow'], ['Old song', 'New song'], ['Umbrella', 'Dance in the rain'],
  ['Street food', 'White tablecloth'], ['Cry at films', 'Never'], ['Pancakes', 'Eggs'], ['Museum', 'Market'], ['Tent', 'Hotel'], ['Whisper', 'Laugh loudly'], ['One big blanket', 'Each their own'], ['Know the ending', 'Never tell me'], ['Paint the walls', 'Leave them white'], ['Stay', 'Go'],
];
