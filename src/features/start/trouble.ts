/** What went wrong, in words that help. Never a code, never blame. */
import { type Problem, trouble } from '@/data/session';
import { feel } from '@/feel';
import { slip } from '@/paper/Over';

const WORDS: Record<Problem, [string, string]> = {
  'no-cloud': ['No server yet', 'This version keeps everything on this phone. Codes work once a server is connected.'],
  'email-used': ['You have been here before', 'This email already has a place. Go back and choose “I have been here before”.'],
  'bad-email': ['Something is off with the email', 'Have another look at it.'],
  'weak-password': ['Make it a little longer', 'At least eight letters. A small sentence is best.'],
  'wrong-login': ['That does not open the door', 'Check the email and the password once more.'],
  offline: ['No signal', 'Try again when you are online. Nothing is lost.'],
  'too-many': ['Too many tries', 'Wait a few minutes, then try again.'],
  'bad-code': ['Nobody has this code', 'Read it to each other once more. A code works only once.'],
  'own-code': ['That one is yours', 'Give it to your person. Here goes theirs.'],
  'already-paired': ['One of you already has somebody', 'A place is for two. Check the code together.'],
  'recent-login': ['Please go in again first', 'It has been a while.'],
  unknown: ['That did not work', 'Try once more in a moment.'],
};

export function sayTrouble(e: unknown): Problem {
  const { what } = trouble(e);
  const [title, body] = WORDS[what];
  feel.oops();
  slip({ keep: 'letter', title, body, ms: 5200 });
  return what;
}
