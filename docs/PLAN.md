# Mio Amore: what we are building, and where it stands

This is the living list. It holds everything Apurba asked for, the ideas added
along the way, and an honest status for each. Update it whenever something is
finished, changed or thought of.

Status words: **seen on Android** (used on an emulated phone, mostly with two real
accounts), **seen in the browser**, **tested** (automatic tests only), **built**
(written, nobody has watched it work), **open**. Written 27 December 2026, last changed on the 30th.

## What Apurba asked for

| Asked for | Status |
| --- | --- |
| iPhone and Android from one React Native project | Android **seen** on an emulator, a real phone is next. iPhone: **set aside** by Apurba on 27 December 2026. The code is there and stays, nobody has ever run it |
| Sign up, get a code, partner enters it, a couple | **Seen on Android**, with the celebration on both sides. Signing out and in again: everything goes, and everything comes back |
| Optional login | **Seen on Android**: "Just look around", also after signing up, and after a break-up without losing the account |
| With nobody: the first page, not an empty house | **Seen on Android** on 28 December 2026: before your person comes, and after a break-up on both phones. Begin, their code, my account, or the harbour with the pretend Amore, who answers in the chat. If your person joins in the middle of that, the celebration begins. **Tested** with two accounts |
| Her name added later | "Amore" until then: `partnerFallback` in `brand.json` |
| Texts | **Seen on Android**: text, photos both ways, voice, drawer, "Write back" from a notification, writing without a signal (it arrives about 3 seconds after the signal is back), stickers, folded notes, drawings, answers. Two real people used it for the first time on 28 December 2026, and what they found is mended in 1.0.2: the page that went up and down by itself, the strip that stayed huge after a long message. Reactions: **seen in the browser**. Messages for later: written and put aside **on Android**, arriving on time is **tested** |
| Cute moments | **Seen on Android**: album, letters that unfold, a note for the other one's home screen, kisses with the app closed |
| Live map, both walking, distance, time, the way | **Seen on Android**: real streets, both faces, on foot and by car, also with the app put away |
| Mini games | Thirteen, and Fingertips. All **seen on Android** against a second account, live |
| "More fun, interesting and good mini games" (30 December 2026) | Six new ones, all **seen on Android** and **tested** between two accounts: carrom, hand cricket, paper boats, Ludo, tug of war, and head, belly, feet. They stand on a shelf now, all to be seen at once |
| "Some more features" (30 December 2026) | Fireworks for two and the turn of the year, a letter that opens at midnight, one photo a day each, cards with things to do: all **seen on Android**. Midnight itself with the finished 1.1.0 code and the emulator's clock set to 31 December. None of it on a real phone yet |
| "How will the new and existing users get to know that? nobody clicks that inside" (30 December 2026) | **Seen on Android**, also with a real update from 1.1.0 to 1.1.1: the page "What is new" comes up once by itself, then cards lie on Home, each gone as soon as it is tried or put away, and new boxes wear a flag. If one of the two phones is behind, both are told. New couples get none of that, but eight stamps to collect, and fireworks when the sheet is full |
| "Our 2026 … like a spotify wrapped … make it goated", every year anew, two weeks before and two after New Year (30 December 2026) | **Seen on Android**: a show of up to thirteen pages with its own waltz and a poster to share. With the pretend couple's full year and with two real accounts that were one day old, on a large and on a small phone, opened from the closed app, with the clock on 5 and on 15 January. The counting is **tested**, also where clocks change in summer |
| Games through the server, each on their own phone | **Seen on Android**, and **tested**: every game between two accounts, played as fast as they can, both writing at once, one going away and coming back |
| "What is it?" as one knows it from Scribble | **Seen on Android**: almost 500 single words, three to choose from by chance, and none comes again before all others had their turn. 90 seconds, a letter or two that show up. What is said lies below the drawing, the same on both phones: whose face, on their paper, a wrong guess crossed out, "so close!", "yes!". One word is a guess, a sentence is just talk |
| Short instructions for every game | **Seen on Android**: the first time by themselves, later behind the "?" |
| Small Instagram: photos, films, following couples | **Seen on Android**: window, film made small and posted in the background. Following, asking, blocking: **tested**, and seen with the pretend couples |
| Meticulously designed notifications | **Seen on Android**, with their otter's face or their photo, quiet at night, kiss back, write back. Within seconds since 28 December 2026: the push key is in place, Google confirmed the knock, and Apurba's own phone rang. Without the key it is about 15 minutes |
| Home-screen widgets | All six **seen on Android** in every situation listed in `src/features/out/README.md`. iPhone: **built** |
| Days and years together | **Seen on Android**, also at midnight with the app closed |
| Dates, countdowns on widgets and in notifications | **Seen** on Home, widget and in a notification. A planned reminder rang with the app closed; Android may be up to an hour late with it |
| For both, only me, or a surprise | Dates, letters, photos: **tested**. The choice when posting to the square: **seen on Android** |
| Own photo instead of the otter | **Seen on Android**, everywhere a face is shown |
| No AI look, crafted | A rule for every screen: docs/DESIGN.md |
| Smooth, familiar to our generation | Measured on the emulator, frames a second while scrolling: Home 51, chat 58 to 60, album 57, Together 50, the gelato game 55, a strike at carrom 55 to 60, the show of the year 40 to 60 (on the emulator the graphics card of the PC is what holds it back: our own work takes 6 to 10 ms), the harbour itself 30, with or without the finale of the fireworks. While somebody writes quickly, a letter is heard after 25 ms (270 before 28 December). Back from another app, the first message is with the other one in under a second (up to 14 before). Seven hard flings through hundreds of old messages leave the page empty for 0.4 of 10 seconds (6 before 1.0.2) |
| Small phones | **Seen on Android** at 360 points wide: the rooms, and the long sheets, where the main button always stays in sight |
| Uploading never feels like waiting | **Seen on Android**: a photo lies in the chat at once, a post is in the feed at once and goes on by itself with the app closed |
| Production ready: Firebase, Expo, git | Firebase: accounts, database in Mumbai and rules are live, the Android app is registered. Expo: project, recipe for the stores (`eas.json`) and settings are there, no build has been made there yet. Git: a fresh copy installs from zero and passes every check, and GitHub repeats them after every push. Two of the first four of those runs failed. On 27 December the tests used another connection to Firebase on Linux than a phone does, mended the same evening. The one of the 28th was a real bug, mended on the 30th: an account whose erasing was interrupted and repeated could leave things on the server (docs/ARCHITECTURE.md, "Erasing the account"). The other two that failed that day were the tests' own line to the server. Since 30 December 2026 the tests have more time there, whatever fails gets a second try, and the name of a failed test stands on the page of the run. App files are handed out under Releases |
| Going away again | Signing out and erasing the account: **seen on Android**, with a look at the server afterwards: nothing is left |
| Breaking up, from the page with your passport | **Seen on Android** on 28 December 2026, from both sides: with the chat open, with the app closed, and without a signal (then nothing happens, and it says so). Everything the two shared is gone from both phones and from the server, mine as well as theirs. What the first version had left lying around goes away by itself with the update |
| One tick, two ticks, blue | **Seen on Android**, sent, arrived and read by a second account, also with the app put aside |
| Documentation for other AI models | This folder, AGENTS.md, and a README in `src/features/out` and in each of `modules` |

**On a real phone and the real server** (28 December 2026): installing, signing up, the couple
code, messages both ways, a kiss, a reaction, ringing with the app closed, and erasing the
partner's account again. The partner was `tests/robot.ts`.

## Still open, in this order

1. How it feels day after day on a real phone: speed, sounds, the widgets on that phone's own
   home screen, the map outdoors. Some makers stop apps in the background; if news come
   late, look for "battery" in the phone's settings for the app.
2. Two real people, each with a phone: begun on 28 December 2026. Whatever they stumble over comes first.
3. Everything that needs money or a store: docs/SETUP.md step 5.

To try two people on one computer: `tests/robot.ts` is a second person made of code. It
also plays every game, draws and guesses. With `--real --answers` it is the partner of a real
phone, on the real server (read the top of that file first: it makes a real account).

## How it must feel

Apurba's words, 26 December 2026: "smooth af", the best UI and UX, made for our
generation, and nothing may ever look stuck. For every screen that means:

1. **Everything answers at once.** A tap moves something in the same instant.
   Screens open with what the phone already has. No blank page, no spinner in
   the middle of the screen.
2. **Done means done.** Sending, loving, answering and posting show the finished
   result straight away. The network catches up later, unseen. Undo instead of
   "Are you sure?" wherever it can be undone.
3. **Things travel, they do not swap.** A photo grows out of the place where it
   lay, a letter unfolds, a sheet of paper slides in. Every movement can be
   caught halfway and thrown back.
4. **The gestures people already know.** Double tap to love, swipe to reply,
   hold to react, swipe between photos, pull down to close, hold for a preview,
   swipe back from the edge.
5. **Measured, not claimed.** Steady 60 frames a second while scrolling on an
   ordinary Android phone, checked with real numbers before a screen counts as
   finished. The phone's "reduce motion" setting is respected.

### Posting without waiting

- The moment a photo or film is chosen it is there: a photo lies in the chat, a post
  is on top of the feed, shown from the phone's own file.
- Making it smaller begins while the words are still being written. What is not done
  by then is done on the way out, and nobody notices.
- Files go in small pieces and remember which pieces arrived. A lost signal, a locked
  screen or a closed app cost nothing: it carries on by itself.
- Others see a post only when it is complete, so nobody meets half a film.
- Without a signal nothing looks different. No frozen bar, no "not sent", no lost
  post. The only sign is "on its way" under a post.

How it is made: `src/data/blobs.ts` (chat, album), `src/data/outbox.ts` (the square),
`src/features/chat/develop.ts`. Films may last 20 seconds, because they travel through
Firestore. Longer ones need ordinary file storage (Firebase Storage, Amazon S3 or
similar). That can cost money, so it is a question for Apurba.

## Surprises: "for both of us" or "just me for now"

Asked for on 26 December 2026. It belongs on everything that can be shared:
photos, notes, letters, dates, wishes, songs and posts for the Piazza.

**What you see.** A small luggage tag on the thing you are making. Turn it over
to choose:

- **For both of us.** As always.
- **Just me for now.** It goes into your own drawer. Then, if you like, choose
  when it comes out: when you decide, on a day and time, or when you both hold
  your screens at the same moment.

If a day is chosen, choose one more thing: **hidden** (your partner knows
nothing) or **wrapped** (a parcel turns up on their countdown, with no hint of
what is inside).

**How it stays a real surprise.** Hiding something on the partner's screen is
not enough, so it never gets to their phone early (`src/data/gifts.ts`):

1. *Just me* is a document marked `me: 1`. It is sealed with a key only my phone
   has and saved in my own drawer as a backup. The partner gets no document, no
   badge, no count, and the bay does not grow until it is shown.
2. With a time chosen, a sealed copy waits on the server. The rules refuse to
   give it to the partner before that moment, by the server's own clock. It
   opens on time even if my phone is switched off that day.
3. Their phone knows that there is something, and when, but not what. If it is
   not *wrapped*, the app does not mention it at all.
4. Leaving the couple deletes unopened surprises.

`tests/cloud/surprise.test.ts` and `gifts.test.ts` check all of this with two
real accounts.

## Dates, countdowns, widgets, notifications: one system

A date is set once and everything else follows from it.

- **Dates:** anniversaries (worked out alone), birthdays, a trip, the next time
  you see each other, "nothing in particular, just Friday".
- **On the widget:** the next date, or one you pick. For a reunion, the two
  otters swim a little closer each day and hold hands on the last one.
- **Notifications:** 30, 7, 3 and 1 day before, and on the morning itself. Each
  date chooses its own; quiet hours are respected; a widget is never replaced by
  a nagging reminder. The words change with the distance, and the picture is the
  couple's own marbled paper.
- **Surprises:** the partner's phone only ever says "Something is waiting for
  you on Friday. No peeking."
- Reminders are set on each phone itself, so they arrive without internet.
  Which ones, when and with which words is decided in `src/features/out/reminders.ts`
  (tested); `ring.ts` hands them to the phone. Never more than one a day,
  never at night, and on the partner's birthday one just before midnight.

How widgets and notifications are made: `src/features/out/README.md`.

## The live map

Asked for on 26 December 2026.

**What you see.** A real street map in the app's own colours: cotton paper land,
painted sea and rivers, streets like seams. Two felt faces stand where you are
and glide along as you walk. Between them runs a red thread that follows the
actual streets. Above it: how far, and how long on foot, by bike or by car.

**What it does.**

- Both positions update every few seconds while either of you is moving, and the
  faces move smoothly in between. If one goes quiet it says so ("4 minutes ago")
  and never pretends to be live.
- The next turn is written out ("left into Park Street, 120 m"), and one button
  hands the whole route to the phone's own maps app.
- **Meet in the middle:** the app picks a point halfway along the route and leads
  you both there.
- **Home safe:** share one walk, until you arrive. It ends by itself.
- Without internet: last known places, straight distance and an arrow.

**Who sees whom.** Each person switches sharing on for themselves: while the map
is open, for 15 minutes, for an hour, or until they arrive. It always shows that
you are visible, and stopping is one tap. Positions are encrypted like
everything else, so our server cannot read them.

**How it is made.**

- Positions travel through `src/data/live.ts` (`spot`), which already repeats
  every 2.5 seconds while someone is active.
- Map drawing: MapLibre, with tiles from OpenFreeMap. Its own page says there is
  no limit on requests, commercial use is allowed, credit is required and there
  is no guarantee it stays up (openfreemap.org, read 26 December 2026).
- The way is worked out on the phone from the same map tiles, so there is no
  route service, no limit and no cost (docs/ARCHITECTURE.md, "The map").

## Ideas on the table

Added on 26 December 2026, growing out of the surprises idea:

- **Shake the parcel.** A wrapped surprise can be shaken. You feel it move in
  your hand and hear something. It tells you nothing useful.
- **Paws behind the back.** While you hide something, your otter on your
  partner's screen stands with its paws behind its back.
- **Open it together.** Some things only open while you both hold the screen.
- **Seven little days.** The week before an anniversary, one small thing opens
  each day. If you prepare nothing, the app offers your own old photos.
- **Secret planner.** Three weeks before a birthday the app reminds only you,
  with the little things you once noted: "peonies, not roses".
- **Same day, both ways.** You both hide something for one date. They open at
  the same moment.
- **Letter to next year.** Sealed by both. Neither can open it early.
- **On this day** as a taped photo on the widget.

Earlier ideas, still planned: letters with wax seals and "open when" tags; a
date deck; a wish list that turns into memories; a jar of reasons; a private
notebook of little things; a mixtape; "home safe" walks; private cycle care;
games (noughts and crosses, truth or dare, a wheel that decides). New since 30 December 2026: "Who said it?"
with old messages of your own, minigolf in the harbour, throwing a ball of wool into tea cups, and a quilt of
all your moods, one patch for every day.

## Rules we keep

- Nothing punishes: no streaks to lose, no guilt, no sad otter because you were
  busy.
- Private things are encrypted before they leave the phone. We cannot read them.
- Nothing is shared by default. Location, Piazza and cycle care start switched
  off, and stopping is one tap.
- The basics are never locked behind payment.
