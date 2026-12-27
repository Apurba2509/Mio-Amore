# Mio Amore

A little place for two. A private app for couples, for Android and iPhone, made
with React Native and Expo.

Two felt otters float in a small Italian harbour that is lit by the real sky
where you are. Every kiss, letter, photo and answer you share makes the village
grow. Everything private is sealed on the phone before it is sent anywhere.

![Home at golden hour, the album with the couple's own marbled paper, and the same page by candlelight](docs/preview/home.jpg)

## What is in it

- **Two people, one code.** Sign up, get a code, your person enters it, and both
  phones celebrate at the same moment. Or just look around with a pretend
  partner called Amore.
- **Home.** The living bay, how long you belong together, kisses and hugs that
  fly over, moods, a question of the day that opens when both have answered,
  and the dates you look forward to.
- **Chat.** Messages, photos, voice, stickers, drawings that draw themselves
  again, folded notes, and messages for later.
- **The album.** Photos taped in by month, and letters with a wax seal, some to
  be opened only when it rains.
- **Together.** Five small games, a jar of reasons, a list of wishes, and
  touching each other's fingertips through the glass.
- **The map.** Both of you, moving, how far apart, and the way to each other
  along real streets, on foot, by bike or by car. Worked out on the phone.
- **La piazza.** A small square where couples show photos and short films to the
  couples they let look in. No follower counts, no ranking, and it ends.
- **Surprises.** Dates, letters and photos can stay yours until the day comes.
- **Outside the app.** Four widgets, notifications with your person's own otter,
  and countdowns. They work without our having a server that could read them.

**What works and what has not been tried yet:** [docs/PLAN.md](docs/PLAN.md).

## Run it

You need Node 20 or newer.

```
npm install
npm run web          # quickest look, in a browser
```

On Android, with an emulator or a phone plugged in (needs Android Studio):

```
npm run android
```

On Windows, long folder names can break that. This always works and leaves a
ready app file for a phone in `builds/` (the first time takes about half an
hour, later a few minutes):

```
npm run build:android
```

An iPhone build needs a Mac with Xcode (`npm run ios`) or Expo's build service.
Expo Go does not work, because the app uses native parts Expo Go does not have.

Without a server everything runs on the one phone, with a pretend partner.
**[docs/SETUP.md](docs/SETUP.md) leads from here to two real phones**, step by
step.

While building, `/?h=17.2` shows Home as it looks at 17:12, and `/lab/guest`
goes straight in with the pretend couple. Design pages:
`/lab/scene?h=18&l=21&hold=1`, `/lab/marble`, `/lab/wears`, `/lab/out`.

## Names

App name, id and the word used for a partner who has not joined yet are all in
[brand.json](brand.json). To call her by her real name before she joins, change
`partnerFallback`. Once she joins, her own name is used everywhere.

## Check it

```
npm run typecheck
npm run lint
npm test             # logic, encryption, dates, games, notifications, readable colours
npm run test:cloud   # several real accounts against a local Firebase (needs Java 17+)
```

## Read next

- [AGENTS.md](AGENTS.md): start here if you are an AI model or new to the code
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): data, sync, encryption, couple codes, map, games, outside the app
- [docs/DESIGN.md](docs/DESIGN.md): the look, the light, how things move
- [docs/PLAN.md](docs/PLAN.md): everything asked for, with honest status
- [docs/SETUP.md](docs/SETUP.md): Firebase, notifications, iPhone, stores
- [docs/WORKSHOP.md](docs/WORKSHOP.md): how the felt otters and the village are made

## Thanks to

OpenStreetMap contributors and OpenFreeMap for the map, and the makers of the
four typefaces. Details in [CREDITS.md](CREDITS.md). The code is under the
[MIT License](LICENSE).
