# How it works inside

## The idea in one picture

```
 screen  ──put()──▶  Store (memory + database on the phone)  ──▶ screen updates at once
                        │
                        ▼  sealed (AES-256-GCM), in small batches, retried until it lands
                     Channel ──▶ Firestore ──▶ partner's Channel ──▶ partner's Store ──▶ screen
```

Everything is saved on the phone first and shown at once. The network only
carries it on. With no server configured the app is complete on one phone.

## Pieces (`src/data`)

| File | Job |
| --- | --- |
| `types.ts` | Every kind of document, with its fields. Start here |
| `store.ts` | All documents in memory, written through to SQLite (`db.ts`). `put`, `edit`, `drop`, `list`, `get`. Knows nothing about networks |
| `channel.ts` | One synced stream. There are two: "us" (the couple) and "me" (my own account) |
| `crypto.ts`, `aes.ts` | Keys, sealing, recovery code, couple code |
| `session.ts` | Accounts, signing in on a new phone, couple codes, breaking up, changing password |
| `blobs.ts`, `files.ts` | Photos and voice notes: a file on the phone, sealed, cut into pieces under Firestore's 1 MB limit, fetched when looked at |
| `receipts.ts` | One tick, two ticks, blue: how far something I wrote has come. Small and pure, tested |
| `gifts.ts` | Surprises that open by themselves at a chosen time, guarded by the server's clock |
| `live.ts` | Right-now things: online, typing, holding hands, position. One small sealed document per person, overwritten, no history |
| `piazza.ts` | The public side: profiles, follows, posts, loves, comments, reports. Kept apart from everything private |
| `outbox.ts` | Posts on their way to the Piazza. They are in the feed at once and travel piece by piece behind it |
| `prefs.ts`, `kv.ts`, `secrets.ts` | Settings of this phone; small values; keys in the phone's secure storage |
| `index.ts` | The app's single set of these objects, and the hooks screens use |

Files ending in `.web.ts` are the browser versions.

## Documents

`{ id, k (kind), by (author), at (made), up (changed), me?, gone?, d (content) }`

- **One writer.** Reactions, answers and votes are separate documents whose id
  contains the author (`answer:<question>:<uid>`), so nobody overwrites anybody.
- **Newest wins** where two phones could edit the same thing.
- **A phone reads before it writes.** The server cannot tell which of two sealed
  pages is newer, so it keeps whatever came last. That is why a channel sends nothing
  until it has caught up, why a new phone that comes home sends nothing at all of what
  it found from before the pairing, and why a phone that sees an older page on the
  server than its own puts the newer one back (`channel.ts`, `Store.outdated`).
- `gone: 1` is a deletion that still has to reach the other phone (`Store.drop`). Only when two
  people break up is something taken out without such a mark (`Store.purge`).
- `me: 1` syncs only to the author's own account. The partner never gets it.

## Encryption

- Each account makes an X25519 key pair on the phone. Two partners each combine
  their own private key with the other's public key and arrive at the same couple
  key (HKDF, bound to the couple's id). It is never sent.
- Documents, files and live data are sealed with AES-256-GCM. The document's id
  is part of the seal, so a sealed box cannot be moved to another place.
- The private key is backed up in a vault only the password opens (scrypt). The
  server never sees the password, only a value derived from it that cannot open
  the vault. On Android, scrypt runs in `modules/quick-key`, a small native
  module of our own: JavaScript needs about ten seconds for it on a phone. Where
  the module is missing, `crypto.ts` does the same sums itself, with the same
  result. `node scripts/check-scrypt.mjs` compares it with the official values.
- **Forgotten password:** a phone that still holds the key repairs the vault by
  itself. Otherwise the recovery code opens it. Failing both, the partner is
  asked "is this really them?" and hands over the old keys.
- Nothing goes into Android's own Google backup (`allowBackup` in `app.config.ts`):
  there it would lie unsealed. Signing in brings everything back from our copy.
- What the server can see: who is paired with whom, when documents change and how
  big they are. Not what they say, nor what kind they are.

## A photo instead of the otter

Whoever wants to can use a photo as their picture. `features/you/Picture.tsx`
lets them slide it under a passport frame, and stores two small copies (384 and
256 pixels wide) inside their own sealed `person` page as `face`. There is no
second download, and it works without a connection. `paper/Face.tsx` shows it, or
the otter if there is none; use it wherever a face only says *who*.

The square is separate. A photo is only seen there if its owner said so
(`face.out`), and then only the small copy goes into the couple's public profile
(`inPublic` in `data/look.ts`). Each phone corrects only its own half of that
profile (`freshen` in `features/piazza/state.ts`), because the other half may be
newer than what it knows. Comments and news never contain the photo: they find it
in the profile of whoever wrote them.

## Becoming a couple

1. Signing up makes an 8-letter code (no 0/O, 1/I/L or U). `codes/{code}` holds
   the name, the otter and the public key.
2. The other person enters it and sees whose it is before confirming.
3. `join()` writes the couple, both `members/{uid}` documents and the removal of
   the code in **one** transaction. `members/{uid}` can only be created once, so
   nobody can be in two couples, even if two codes are entered at the same moment.
4. The first phone hears about it through its own `members` document.
5. From then on everything either of them made while waiting belongs to both. A small private
   page (`pair:<me>`) notes with whom, so that a phone that was signed out when it ended knows
   which of its old pages are not its own alone.

The rules that enforce all this are in `firestore.rules`, with comments.

Whoever waits hears it through a listener on `members/<me>`, within a second. In case that
message gets lost the waiting phone also asks by itself, after 4 seconds, 8, and then every
15, on a road that uses no listener (`Session.watchMe`). `tests/many.ts` makes hundreds of
couples at once to see that nobody is ever left waiting.

## Leaving

- **Signing out** means "this phone forgets everything", and that is meant literally. The
  documents, photos, voice and films on the phone are deleted, every key, and every small
  thing any part of the app remembers (`Session.signOut` keeps only what is on its short
  list of things that belong to the phone). What lives outside the app is undone by
  `features/forget.ts`. The server keeps the sealed copy, so signing in brings it back.
- **Breaking up** (`Session.leave`, "Break up" on the page with your passport) deletes everything
  the two shared, on both phones and on the server, no matter who wrote it. What stays is who I am,
  and what I kept only for myself, except surprises that were still waiting for the other one. The
  next partner gets nothing of it, not even the name of a page. In this order:
  1. The server is told that it is over. Without a signal that fails at once, and nothing has
     happened.
  2. The phone lets go of everything in the same moment (`letGo`): documents, photos, keys, and every
     small thing any part of the app remembers. `OF_THE_PERSON` is the short list of what stays.
  3. Behind that, the phone that ended it empties the couple's space (`sweep`). If it is cut off, it
     goes on at its next start. The other phone waits a little, and does it if nobody else has.
  4. Each phone tidies its own corner of the server, where the pages from before the couple still
     lie as a copy (`clearCorner`).

  Whoever was left is told once, in plain words, the next time they open the app (`leftBy`). There is
  no notification for that. The very first version kept everybody's own half; `heal` puts that away.
- **Erasing the account** (`Session.erase`) does both on the server as well: the couple's space,
  their window on the square, the account, and what this person has said in other people's
  windows (`Piazza.takeDown`). The window goes first, because nobody else would be allowed to
  remove it later. An ending that was interrupted is finished by whichever phone opens next.
  `tests/cloud/erase.test.ts` looks at the server with the eyes of its owner: nothing may be left.
- **Where I am** is shared with one person. The switch remembers whom (`map/spots.ts`), so a
  new partner never inherits a yes that was meant for somebody else.

`tests/cloud/forget.test.ts` and `parting.test.ts` check this. They fail if a new corner of the app
remembers something and nobody thinks of forgetting it.

## The shell of the app

`src/app/_layout.tsx` holds what lies over every page, in this order: pages,
`Life` (no picture, see below), the lifted photo, the celebration when two people
become a couple, sheets and slips, hearts and confetti, and the lock.

- **`Life`** wakes the session, starts the pretend partner, hears what arrives
  (`arrivals.ts`), keeps waiting posts moving, and connects the app with the
  world outside it.
- **Back online** (`features/online.ts`): Firestore waits up to a minute between
  two tries. The phone tells us the second there is a network again, and we open
  a new connection then, and also when the app was put aside for more than eight seconds:
  Android cuts the connections of an app that sleeps, without telling it.
- **With nobody**, `(rooms)/_layout.tsx` shows the first page, `Start`: signed out, or signed in with
  an empty seat next to you (`useAlone`), because your person has not come yet or because it is over.
  The house is for two, nobody walks around in it alone. The page knows who has an account: then it asks
  for no name and no wool, only for somebody. From there one can also look around with the pretend partner
  (`session.startDemo`) without touching the account. If somebody enters my code in the meantime, the
  pretending ends by itself (`taken`). What I kept only for myself lies behind "My album" (`app/mine.tsx`).
- An account that was begun on this phone only (no email, possible until 1.0.1) becomes a real one
  without losing anything (`session.keep`).
- **Out of sight** (`features/Room.tsx`, `InSight` in `data/index.ts`): the rooms stay mounted under
  the chat, so coming back is instant. But they do not listen there. Measured on the emulator while
  somebody writes quickly: Home used to be redrawn 29 times behind the chat, now not at all, and a
  letter is heard after 25 ms instead of 270.
- **The scene** is drawn by one Skia canvas for the bay and one for the sea.
  `scene/clock.ts` decides whether it moves: `useAwake()` is false when another
  page, a sheet or the lock covers it.
- **Text fields** (`Field` and `PlainField` in `paper/forms.tsx`) keep their text
  themselves. With React Native's usual way (`value`), a busy phone loses letters or swaps
  them, and a line that is emptied after Enter takes a letter of the next word along.
  `lib/typed.ts` knows what was meant, by the time of the finger, and its test types 70
  ways, faster than anybody can. Whoever takes a text gives back a function: first the line
  becomes empty, then the work is done. Android measures a field again when somebody types, but
  not when we empty it: so an emptied field gets the height of one line until the next letter.
  Without that the strip in the chat stayed as tall as the long message that had just left.
- **Opening a page**: `enter()` (`lib/enter.ts`), and `toChat()` for the chat. A phone that is
  still thinking hears three taps in the same moment, and `router.push` lays three pages on top
  of each other. All of them listen, and draw every message again.
- **Two phones never agree what time it is.** What happens right now ("is writing", "here now",
  what has just come) is judged by when it is heard, never by the time that was sent along
  (`data/live.ts`, `chat/fresh.ts`). What must stay in order gets a time that is never before the
  newest thing that lies there already (`nextAt` in `data/receipts.ts`).

## Chat

`chat/rows.ts` (pure, tested) turns documents into rows: days, groups, quotes,
reactions, ticks. It also knows how tall every row will be. A chosen photo lies in the chat in the same moment, shown
straight from the phone's own photos (`chat/develop.ts`), while the smaller copy
that travels is made behind it. The message gets the same id, so the print never
blinks, and what was not ready when the app was closed is finished the next time.
"Later" sends a message through `gifts.ts`, so it does not
exist on the other phone before its time. Drawings are kept as strokes, not as
pictures: small, sharp at any size, and they draw themselves again.

**Ticks** (`data/receipts.ts`, `chat/Ticks.tsx`): a small clock while something has not left this
phone, one tick when it lies on the server, two when it is on the other phone, blue when it has been
read. Each person has one page, `seen:<uid>`: `got` is written by the session whenever something
arrives, also while the app is closed, and `upTo` by the chat page when somebody really looks at it.
Both are times of messages, so they come from one clock only. A photo has left the phone when all of
it is up, not when its words are. The ticks stand under the last of a few messages said in one breath,
like the time, and beside any other one if the next is not as far. Beside, not below: how far something
has come must never move what lies on the page.

**When the page moves** is decided in one place, `chat/Held.tsx`, on the animation thread. Either it lies
at its end: then it stays there, softly, whatever is said and wherever the keyboard goes. Or a finger has
moved it away from there: then nothing moves it but a finger, and the keyboard by exactly as much as that
has grown (the keyboard library's own list takes a change of height for a keyboard that opens). What came
in the meantime is counted on the button that leads back. Until version 1.0.2 four effects with timers
scrolled to the end, each for a good reason. Two messages from the other side moved the page ten times, up
and down, while somebody was reading further up. Never call `scrollToEnd` from an effect again.

**How tall things are.** The list (FlashList) takes 200 points for whatever it has not measured yet, and does
not think again about what lies further up. A chat opens at its end, so whoever scrolled up met messages that
shrank from 200 to 43 points under their finger. `tallOf` in `chat/rows.ts` works out the real height, down to
the line breaks, with the widths of the letters out of our font, and `chat/guess.ts` hands it to the list. A
test holds the numbers to what a phone has measured. If you change `Slip.tsx`, change `tallOf` with it.

## The map

- **Tiles** come from OpenFreeMap as vectors and are coloured by us
  (`features/map/style.ts`). MapLibre draws them on phones, `maplibre-gl` in the
  browser; `PaperMap` hides the difference.
- **The way** is found on the phone. `lib/mvt.ts` reads the same tiles, `lib/ways.ts`
  makes a net of streets out of them and searches it (A*), by foot, bicycle or
  car, with one-way streets, stairs and speeds. So there is no route service, no
  cost, and nobody is told where you two are. Compared with a real route service
  in Florence the ways were 1 to 24 percent longer.
- **While you both walk** the way is looked for again after 45 metres, at most every
  seven seconds. In between, `lib/pickup.ts` cuts off what lies behind each of you,
  so the thread and the minutes shrink with every step.
- **Limits:** there is no traffic, no opening hours, and a very long way (another
  city) shows distance and direction instead.
- **Sharing** goes through `live.ts`, sealed. It starts with a tap, has an end,
  and on Android keeps running in the pocket with a visible notification.

## Games

A game is a `game` document (who starts, a seed, what it is played for) and `move`
documents. The whole state is worked out from the moves (`games/rules.ts` and
`games/table.ts`, pure, tested), so both phones always agree, nobody has to ask a server
who won, and nothing can be lost. A move is on the other phone in about a tenth of a
second plus the way through the internet (`tests/cloud/games.test.ts` measures it).

- **In turns:** quilt, four in a row, faces. Each move is a document `move:<game>:<n>`.
- **Each for themselves, whenever they like:** one more scoop, a word for you. Each has one
  sheet of their own, `move:<game>:<person>`, and `judged()` says who won when both are done.
- **Drawing** is one move that grows: `move:<game>:0` is written again after every stroke
  (at most every 900 ms, and only if the other one is at the table), marked `open`. The
  other phone draws what is new and may guess already. Without `open` it is done: only
  then it rings, and only then the widget shows it. Guesses and what is said in between are
  moves of their own, so both can write at once.
- **The clock in "What is it?"** (`games/scribble.ts`) runs only while both sit at the table.
  Whoever draws sends the seconds left along with every stroke (`left`), and the other phone
  counts on from there. Each phone finds out by itself which letters it shows, from the
  seed. A right guess counts more than a clock that has run out (`overOf`), whatever arrives first.
- **Who may write what** is at the top of `games/moves.ts`: every place has one writer, so
  nothing is lost when both of you do something at once. Screens and tests use the same functions.
- **Both tap "play" in the same second:** each table remembers which one came before it
  (`setup.after`). Two that came after the same one are twins, and both phones choose the
  same one of them (`meetAt`). What somebody has made for the other one is never put away for it.
- **"Do you know me?"** is answered by each on their own, and compared when both are done.
- **Who won is said last** (`SUSPENSE` in `app/play/[id].tsx`): the thread is sewn, the
  tiles have turned, the wool has landed. Never let a headline be faster than the board.
- **What was missed is played again** (`useReplay`): whoever comes back sees every move of
  the other one, one after the other. In a game of memory that is only fair.
- **At the table** (`Seats.tsx`): `live.at` says who is looking at the same board right now.
  Tap your own otter to throw something. It is an ordinary `touch`, so it also arrives when
  nobody is there.
- **Playing for something** (`Stake.tsx`): the one who loses owes it, until the other one
  says it is paid. Together keeps the list.
- **One more scoop** runs entirely on the animation thread, with fourteen scoops that take
  turns (`boards/Gelato.tsx`), so it stays smooth however high the pile gets.

A new game needs: rules with a test, a few short lines that explain it (`how` in
`content/games.ts`), a board in `games/boards/`, a cover in `together/Covers.tsx`, a painter in `out/boards.ts` for the widget, a sentence in
`out/cards.ts`, and a move for the pretend partner in `demo/play.ts` and `tests/robot.ts`.

## The square

Everything here is public on purpose or for followers, and nothing private can
reach it: other documents, other rules, other files. A post is written to the
**outbox** first and is in your feed in the same moment, shown straight from the
phone (`raw`). The outbox makes it small on the way out (`piazza/ready.ts`), which
has usually begun while the words were being written. `piazza.place()` sends
the files in pieces that are never written twice, and the post itself last, so
nobody meets half a film. `tests/cloud/outbox.test.ts` cuts the connection in the
middle and starts the app again. Films are at most 20 seconds and made small on
the phone (about 3 MB), because they travel through Firestore like photos do.

## Outside the app

Widgets, notifications and the closed app: [src/features/out/README.md](../src/features/out/README.md).

## Tests

- `tests/unit` (129): encryption, store, dates, the calendar, typing, two clocks that do not agree, readable colours, the village, the
  marbled paper, reminders, chat rows, street tiles and ways, game rules, what
  notifications say, films on their way out, cutting a profile photo, and that
  every spring names its mass. A few seconds.
- `tests/cloud` (65): real accounts on a local Firebase. Signing up, codes, two
  people entering codes at once, syncing, offline, breaking up, lost passwords,
  a phone-only account that becomes a real one, an old phone that must not write
  over newer pages, every game between two phones played to its end with a stopwatch,
  surprises that must not leak, interrupted uploads and posts, and the public feed as seen by a nosy stranger.
  `tests/browser.ts` makes Node use Firebase's browser build, because its Node
  build sometimes misreads messages and reports "client is offline".
  Timed surprises are read with a one-off request (`gifts.ts` says why): on a
  standing connection the rules take the time when that connection was opened.

## Known limits

- **iPhone builds have never been tried.** The code is there for both, but only
  Android and the browser have been seen running, and Android only on an emulator.
- Photos, voice notes and films travel in Firestore pieces. Simple and free for
  two people, but for many users Firebase Storage would be the better place.
- Without an Expo project there are no instant notifications. The phone looks for
  news by itself now and then: see [SETUP.md](SETUP.md).
- Android repaints widgets when you leave the app and when the closed app is
  woken, so just after midnight the number of days can be a little late.
- Reports from the square are stored but nobody has a page to read them yet.
