/**
 * The daily question. Both answer, then both answers open.
 *
 * APPEND ONLY: an answer remembers its question by category and position, so
 * never reorder or delete lines. Add new ones at the end of a list.
 */
import type { CardName } from '@/paper/theme';

export const CATS = {
  sweet: { label: 'Sweet', tone: 'blush' },
  silly: { label: 'Silly', tone: 'butter' },
  deep: { label: 'Deep', tone: 'marina' },
  then: { label: 'Back then', tone: 'cream' },
  dream: { label: 'Someday', tone: 'marina' },
  day: { label: 'Everyday', tone: 'sage' },
  us: { label: 'Us', tone: 'blush' },
  taste: { label: 'Food', tone: 'cream' },
} as const satisfies Record<string, { label: string; tone: CardName }>;
export type Cat = keyof typeof CATS;

const Q: Record<Cat, string[]> = {
  sweet: [
    'What is a tiny thing I do that always makes you smile?',
    'When did you last think of me out of nowhere? What set it off?',
    'What do you like about the way I laugh?',
    'Which photo of us is your favourite, and why that one?',
    'What is something nice I said that you still remember?',
    'If you could thank me for one thing from this week, what would it be?',
    'What do I do that makes you feel looked after?',
    'Which three words would you use for me, if "nice" were not allowed?',
    'What is something about me you hope never changes?',
    'When do you feel closest to me?',
    'What is a small thing about today you wish I had been there for?',
    'What song sounds like me?',
    'What do you tell other people about me?',
    'What is the kindest thing you have seen me do?',
    'What is one thing I am better at than I think?',
    'Which part of my face do you look at first?',
    'What would you put in a care package for me right now?',
    'What is your favourite thing I wear?',
    'What does a good goodbye from me look like?',
    'If you wrote me a one-line letter today, what would it say?',
    'What is a compliment you have been meaning to give me?',
    'What was the last thing I did that surprised you, in a good way?',
    'What smell makes you think of me?',
    'What is your favourite way to be woken up by me?',
    'Which of my habits have you secretly started copying?',
    'What do you love about how I talk to other people?',
    'What moment with me would you like to live twice?',
    'What makes me a good person to have on your side?',
    'What is the best hug we have had so far?',
    'What do you hope I know without you having to say it?',
  ],
  silly: [
    'If I were a snack, which one, and be honest?',
    'You get one superpower, but it only works when you are holding my hand. What is it?',
    'What would our joint wrestling name be?',
    'Which animal do I turn into when I am hungry?',
    'What would our reality show be called?',
    'If we swapped bodies for a day, what is the first thing you would do?',
    'What is the most dramatic thing I have ever done over something tiny?',
    'Describe me the way a bored tour guide would.',
    'If our love story were a film, who plays you, and who plays me?',
    'Which emoji do I overuse?',
    'What crime would we get caught for together?',
    'You have to give me a new middle name. What is it?',
    'What would be written on my warning label?',
    'If we opened a shop together, what would we sell badly?',
    'What is the worst gift you could possibly give me?',
    'Which cartoon character has my energy in the morning?',
    'We are stuck in a lift for three hours. What are we doing by hour two?',
    'What is the strangest thing you find attractive about me?',
    'Which of us would survive longer in a zombie film, and why is it not you?',
    'If I had a theme tune when I walked into a room, what would it be?',
    'What do you think I dream about?',
    'You can replace one of my household jobs with a dance. Which job, which dance?',
    'What would our pet say about us behind our backs?',
    'If you had to describe our first date in three sounds, what are they?',
    'What is a hill you would happily die on that I find ridiculous?',
    'Rate my singing out of ten, then explain yourself.',
    'If we were two pieces of furniture, which ones?',
    'What is the pettiest reason you have ever been annoyed with me?',
    'You have to name a gelato flavour after me. What is in it?',
    'What would we argue about on a desert island?',
  ],
  deep: [
    'What is something you find hard to ask me for?',
    'When you are upset, what helps, and what makes it worse?',
    'What did love look like in the home you grew up in?',
    'What are you a little afraid of telling me?',
    'What makes you feel respected?',
    'When was the last time you cried, and did you tell anyone?',
    'What is something you forgave but have not forgotten?',
    'What do you need more of from the people around you?',
    'What is a belief you have changed your mind about?',
    'What do you worry about at two in the morning?',
    'What does being loyal mean to you, exactly?',
    'What part of yourself are you still learning to like?',
    'What is the bravest thing you have done that nobody noticed?',
    'How do you know when you can trust someone?',
    'What do you wish people asked you about more?',
    'What did you need to hear as a child?',
    'What is something you have never been thanked for?',
    'When do you feel most like yourself?',
    'What does a safe home feel like to you?',
    'What is a boundary you are proud of?',
    'What would you like me to do when I have hurt you without meaning to?',
    'What are you carrying right now that I might not know about?',
    'What is something you are jealous of, even though you know better?',
    'What does "enough" look like for you?',
    'Which goodbye still sits with you?',
    'What do you hope people say about you when you are not in the room?',
    'What is something you want to stop apologising for?',
    'Where in your life do you feel behind, and says who?',
    'What does your body do when you are stressed, that I could learn to spot?',
    'What would you do differently if you knew nobody would judge you?',
  ],
  then: [
    'What was your very first thought about me?',
    'What were you like at school, in one honest sentence?',
    'What was your favourite place to hide or be alone as a child?',
    'What did you want to be at eight years old?',
    'Which teacher do you still think about?',
    'What is the most trouble you ever got into?',
    'What did your room look like when you were fifteen?',
    'Who was your first crush, and what on earth were you thinking?',
    'What is a family story that gets told every single year?',
    'Which toy or object did you love the most?',
    'What is a smell that takes you straight back to childhood?',
    'What was the best birthday you ever had?',
    'What did you believe as a kid that turned out to be completely wrong?',
    'What was the first thing you bought with your own money?',
    'Which holiday do you remember best, and what went wrong on it?',
    'What song did you play on repeat at sixteen?',
    'Who in your family are you most like?',
    'What is something your younger self would be amazed by?',
    'What is the worst haircut you have ever had?',
    'What was the last thing you did before you met me that turned out to matter?',
    'What was the first time you felt properly grown up?',
    'What was your comfort film or show when you were small?',
    'What did you and your best friend do all day?',
    'What was a rule at home you never understood?',
    'What is a place from your past you would like to show me?',
  ],
  dream: [
    'It is a free Tuesday ten years from now. What are we doing?',
    'Which city could we disappear to for a month?',
    'What does our kitchen look like one day?',
    'What is something you want to learn, however pointless?',
    'If money were sorted, how would you spend a normal week?',
    'What is a tradition you would like us to start?',
    'Which journey do you want us to take by train?',
    'What would you like to be known for?',
    'What is on your list that you have never told anyone?',
    'Would you rather have a house by the sea or in the hills, and what is on the balcony?',
    'What is one thing you want us to be able to say we did before the year ends?',
    'What animal are we getting, and what is its ridiculous name?',
    'Where do you want to watch a sunrise with me?',
    'What would our small business be, in the version where it works?',
    'What do you want old us to still be doing?',
    'Which skill of yours would you love to be paid for?',
    'What kind of party would you throw if nobody could say no?',
    'What would you plant if we had a garden?',
    'What is a scary goal you half want and half avoid?',
    'Which festival, anywhere in the world, are we going to?',
    'What would you put in a time capsule for us to open in twenty years?',
    'What does a perfect rainy Sunday look like, hour by hour?',
    'If we wrote a book together, what is it about?',
    'What do you want to have less of, five years from now?',
    'Which part of the world do you want to eat your way across?',
  ],
  day: [
    'What was the best ten minutes of today?',
    'What is something that annoyed you today that you can laugh about now?',
    'What do you need this week: rest, fun, or progress?',
    'What is one thing I could take off your plate?',
    'What have you been putting off?',
    'What are you looking forward to in the next seven days?',
    'What did you eat today, and did it deserve you?',
    'What song has been stuck in your head?',
    'What is something you learned this week?',
    'Who made your day a little better recently?',
    'What is the last thing that made you laugh out loud?',
    'What time of day are you at your best?',
    'What would make tomorrow easy?',
    'What is a small thing you did for yourself lately?',
    'What is on your mind that is taking up too much space?',
    'What is the most useful thing you own?',
    'Which app do you wish you opened less?',
    'What is your current comfort watch?',
    'If today had a title, what would it be?',
    'What is something ordinary that you find beautiful?',
    'What do you do in the first five minutes after you wake up?',
    'What is one thing you want to say no to?',
    'How full is your battery right now, out of a hundred? What would charge it?',
    'What colour was today?',
    'What are you quietly proud of this month?',
  ],
  us: [
    'What is our best inside joke, and does it still make sense?',
    'What do we do better than most couples?',
    'Which of our small routines would you miss the most?',
    'What is something we should do more often?',
    'What did we argue about that looks silly now?',
    'What is the bravest thing we have done together?',
    'How do we make up best?',
    'What do you think our friends say about us?',
    'What did you learn about yourself since we met?',
    'What is something about us that nobody would guess?',
    'If we had a motto, what would it be?',
    'What is one thing you would like us to do without our phones?',
    'What was the moment you knew this was different?',
    'What is a date we should repeat, exactly the same?',
    'What do you need from us in a hard week?',
    'Which of us says sorry first, and how do you feel about that?',
    'What are you glad we never gave up on?',
    'What is something we are still figuring out?',
    'Where were we the happiest so far?',
    'What is a promise you want us to make to each other?',
    'What do we have in common that matters, and what do we not have in common that also matters?',
    'What does a perfect lazy evening with me look like?',
    'What is one thing you want to be braver about in this relationship?',
    'If someone asked how we met, what is the version you tell?',
    'What would you like to celebrate about us that we never celebrate?',
  ],
  taste: [
    'What are we ordering tonight if calories were imaginary?',
    'What dish tastes like home?',
    'What is the best street food you have ever had, and where exactly?',
    'What is your most controversial food opinion?',
    'Which meal of ours would you eat again tomorrow?',
    'Tea, coffee, or something worse? How do you take it?',
    'What food did you hate as a child and love now?',
    'If you could only keep three spices, which ones?',
    'What do you cook when you want to impress someone?',
    'What is your order at a place you have been to a hundred times?',
    'What is the perfect midnight snack?',
    'Sweet or salty, and what is the evidence?',
    'Which dessert would you defend in court?',
    'What did you eat the last time you were really happy?',
    'What food should we learn to make together, badly at first?',
    'Who in your family makes the thing nobody else can copy?',
    'What is something you pretend to like?',
    'Describe your dream breakfast in unreasonable detail.',
    'What is the spiciest thing you have survived?',
    'Which two foods should never touch?',
  ],
};

export interface Question {
  id: string;
  cat: Cat;
  text: string;
}

export const QUESTIONS: Question[] = (Object.keys(Q) as Cat[]).flatMap((cat) => Q[cat].map((text, i) => ({ id: `${cat}${i}`, cat, text })));
const BY_ID = new Map(QUESTIONS.map((q) => [q.id, q]));
export const questionById = (id: string) => BY_ID.get(id);

/** Small seeded shuffle, so both phones agree without talking to each other. */
export function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}
export function shuffled<A>(list: readonly A[], seed: string): A[] {
  const r = seeded(seed);
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const EPOCH = Date.UTC(2026, 0, 1);
/** Every question once before any comes back, in an order that is only yours. */
export function questionFor(day: string, couple: string): Question {
  const [y, m, d] = day.split('-').map(Number);
  const n = Math.round((Date.UTC(y, m - 1, d) - EPOCH) / 86_400_000);
  const len = QUESTIONS.length;
  const round = Math.floor(n / len);
  return shuffled(QUESTIONS, `${couple}:${round}`)[((n % len) + len) % len];
}
