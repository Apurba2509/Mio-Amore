<p align="center">
  <img src="assets/icon.png" width="112" alt="Two felt otters, cheek to cheek">
</p>

<h1 align="center">Mio Amore</h1>

<p align="center">A little place for two.<br>
A private app for couples, made with React Native and Expo.</p>

<p align="center">
  <img src="docs/preview/start.jpg" width="24%" alt="The first page: one otter in the harbour, and a free seat next to it">
  <img src="docs/preview/home.jpg" width="24%" alt="Home at golden hour: two otters, 496 days together">
  <img src="docs/preview/map.jpg" width="24%" alt="The map: both of you in Florence, and the way to each other">
  <img src="docs/preview/joined.jpg" width="24%" alt="The marbled paper that is made when two people become a couple">
</p>

Two felt otters float in a small Italian harbour that is lit by the real sky
where you are. Every kiss, letter, photo and answer you share makes the village
grow. Everything private is sealed on the phone before it is sent anywhere.

It is a house for two. Whoever has nobody, not yet or not any more, stands in front of it, on
the first page: there you send your person a code, enter theirs, or just look around with
Amore, who is only pretending, but answers when you write.

## Every room

### Home

The living bay, how long you belong together, and small things you send without
needing a reason. It follows the real sunrise and sunset. Tell each other how you
are, answer the question of the day together, and count down to what comes next.
Hold a finger on the water at the same time, and your otters hold hands.

<p>
  <img src="docs/preview/home-day.jpg" width="24%" alt="Home by day">
  <img src="docs/preview/home-page.jpg" width="24%" alt="The page below the bay: moods, the question in a bottle, tickets to coming dates">
  <img src="docs/preview/home-night.jpg" width="24%" alt="Home at night">
</p>

### Chat

A string between two tins. Messages, photos, voice, stickers made of your own
otter, drawings that draw themselves again, folded notes, and messages for later.
One tick is on its way, two have arrived, blue is read.

<p>
  <img src="docs/preview/chat.jpg" width="24%" alt="The chat. Blue ticks: Mia has read it. Grey ones: it has arrived">
  <img src="docs/preview/chat-more.jpg" width="24%" alt="Everything you can send">
</p>

### Together

Seven small games for two phones. Each of you plays on their own, and every move is
on the other screen a moment later. Whoever is not there finds it as it was, and is
shown what they missed.

| Game | What you do |
| --- | --- |
| One more scoop | Stack gelato as high as you can. A little flag shows how high the other one is, right now |
| A word for you | Hide a word for each other. Six tries, and a hint if you are kind |
| The quilt | Sew a thread each. Whoever closes a patch, owns it |
| Four in a row | With wool, in glass tubes |
| Faces | Find the two that pull the same face |
| What is it? | One draws, the other one sees every stroke and guesses. 90 seconds, almost 500 words, a letter or two as a hint. A word is a guess, a sentence is just talk |
| Do you know me? | Seven questions, asked twice |

Every game explains itself in a few lines the first time, and again behind the little
"?" whenever you like. Play for a back rub or a big breakfast: what somebody owes
stays on the wall until it is paid. Tap your own otter during a game to throw a kiss
across the table. There is also a jar of reasons, a line full of wishes, and touching
each other's fingertips through the glass.

<p>
  <img src="docs/preview/together.jpg" width="24%" alt="Together: games, the jar, the wishes">
  <img src="docs/preview/game-draw.jpg" width="24%" alt="What is it? Luca draws a star. Mia guesses: a crab? Crossed out. Is it a stair? So close!">
  <img src="docs/preview/game-guess.jpg" width="24%" alt="Guessing: a heart over the sea. Hart was so close, and Mia says: almost!">
  <img src="docs/preview/game-word.jpg" width="24%" alt="A word for you: paper tiles that turn over">
</p>
<p>
  <img src="docs/preview/game-gelato.jpg" width="24%" alt="One more scoop: a high pile of gelato, and the flag of the other one">
  <img src="docs/preview/game-quilt.jpg" width="24%" alt="The quilt: whoever closes a patch, owns it">
  <img src="docs/preview/game-four.jpg" width="24%" alt="Four in a row, with wool in glass tubes">
  <img src="docs/preview/game-faces.jpg" width="24%" alt="Faces: cards with your own two otters">
</p>

### Memories

An album with a page for every month, and letters with a wax seal. Some may only
be opened when it rains, or after a fight.

<p>
  <img src="docs/preview/album.jpg" width="24%" alt="The album">
  <img src="docs/preview/letter.jpg" width="24%" alt="An opened letter">
</p>

### La piazza

A small square where couples show photos and short films to the couples they let
look in. No follower counts, no ranking, and it ends.

<p>
  <img src="docs/preview/piazza.jpg" width="24%" alt="The square, with a short film">
  <img src="docs/preview/couple.jpg" width="24%" alt="Another couple's window">
</p>

### The map, and your room

Both of you, moving, and the real way to each other on foot or by car, getting
shorter with every step. It is worked out on the phone, so nobody is told where
you two are. Your room is a passport, with your otter in it or a photo of you.

<p>
  <img src="docs/preview/map-day.jpg" width="24%" alt="The map by day">
  <img src="docs/preview/you.jpg" width="24%" alt="Your room">
</p>

### Outside the app

Six widgets for the home screen, which you can hang up from inside the app: the days
you belong together, the next date, how your person feels, a note they drew for you,
the latest photo, and the game you are in the middle of. The stamp has a heart: tap
it, and a kiss is on its way without the app even opening. The phone paints them
itself, so they fit every size, change at midnight on their own and are there again
after a restart.

Notifications carry your person's own otter (or their photo), making the face that
belongs to it. Kiss back or write back right there. A post travels in the background,
also when the app is closed.

<p>
  <img src="docs/preview/widgets.jpg" width="24%" alt="Widgets on the home screen">
  <img src="docs/preview/notes.jpg" width="24%" alt="Notifications">
</p>

## Private means private

- What you two share is encrypted on your phones (X25519 and AES-256-GCM). The
  server keeps envelopes it cannot open. How: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
- Surprises are not sent early and hidden. They do not leave the server before
  their day, by the server's own clock.
- Notifications carry no content. The phone fetches it and writes them itself.
- If it ends, everything the two of you shared is deleted, on both phones and on the
  server, and nobody new ever gets any of it.
- No ads, no trackers, no streaks to lose.

## Run it

You need Node 20 or newer.

```
npm install
npm run web          # quickest look, in a browser
npm run android      # with an emulator or a phone plugged in (needs Android Studio)
```

On Windows, long folder names can break the Android build. This always works and
leaves a ready app file for a phone in `builds/`:

```
npm run build:android
```

Expo Go does not work, because the app uses native parts Expo Go does not have.

**Without a server** everything runs on the one phone, with a pretend partner:
choose "Just look around". **For two real phones** you need a free Firebase
project. [docs/SETUP.md](docs/SETUP.md) leads there step by step.

## Check it

```
npm run typecheck
npm run lint
npm test             # encryption, dates, games, notifications, readable colours
npm run test:cloud   # several real accounts against a local Firebase (needs Java 17+)
```

GitHub runs all four after every push ([.github/workflows/check.yml](.github/workflows/check.yml)).

## Names

App name, id and the word used for a partner who has not joined yet are all in
[brand.json](brand.json). Once your person joins, their own name is used everywhere.

## Read next

| Document | What it is about |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Start here if you are an AI model or new to the code |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Data, sync, encryption, couple codes, map, games |
| [docs/DESIGN.md](docs/DESIGN.md) | The look, the light, how things move |
| [docs/PLAN.md](docs/PLAN.md) | Everything that was asked for, with honest status |
| [docs/SETUP.md](docs/SETUP.md) | Firebase, instant notifications, stores |
| [docs/WORKSHOP.md](docs/WORKSHOP.md) | How the felt otters and the village are made |
| [docs/PRIVACY.md](docs/PRIVACY.md) | What is kept, where, and who can read it |

Android comes first. The iPhone version is in the code, but has not been run yet.

## Thanks to

OpenStreetMap contributors and OpenFreeMap for the map, and the makers of the
four typefaces. Details in [CREDITS.md](CREDITS.md). The code is under the
[MIT License](LICENSE).
