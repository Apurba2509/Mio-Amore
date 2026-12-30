# Mio Amore: guide for AI models and new developers

A private app for couples (Expo SDK 58, React Native, TypeScript). Read this
page first, then the document for the part you are changing.

## What matters most here

1. **It must not look generated.** Apurba rejected a first version for looking
   "soooo AI". No purple gradients, no rows of equal rounded cards, no pills, no
   glass. Everything is a thing made of paper, wool, thread or ink. Read
   docs/DESIGN.md before touching a screen.
2. **It must be smooth and never look stuck.** The rules are in docs/PLAN.md
   under "How it must feel". Measure on Android before saying a screen is done.
3. **Private means private.** Anything a couple shares is sealed on the phone
   before it is sent. Never add a field that the server can read "just for now".
4. **It never punishes.** No lost streaks, no guilt, no dark patterns.
5. Words in the app are short, warm and plain. Say what happened and what to do.
   The first people who use it speak Bangla: look a new name up before it goes on a
   screen. One game had to be renamed because its name is slang there. And read every
   line once more for a second meaning: count down in days, never in "sleeps".

Do not commit or push unless Apurba asks for it at that moment, and add no AI
signature to commits. Shut the Android emulator down when you are done with it.

## Where things are

| Folder | What lives there |
| --- | --- |
| `src/app` | Screens (Expo Router). `(rooms)/` are the five rooms of the dock: Home, Together, Memories, Piazza (and Chat, which opens over them). `lab/` holds design pages |
| `src/features` | What screens are made of, one folder each: `start` (signing up, codes), `home`, `chat`, `memories` (album, letters), `year` (the show of a year, `year/show`), `news` (how people hear of something new), `together` (the shelf with games, cards with ideas, jar, wishes), `map`, `piazza`, `you` (settings, lock), `out` (below) |
| `src/features/out` | Everything outside the app: widgets, notifications, and what happens while it is closed. Read `out/README.md` before touching it |
| `src/features/Life.tsx` | Runs as long as the app is open: waking up, arrivals, keys for a new phone |
| `src/games` | Rules and whose turn it is (`rules.ts`, `table.ts`, pure and tested), the board for each game, the seats around it, and what you play for |
| `src/paper` | The interface: paper, stamps, tickets, buttons, switches, sheets, the dock, marbled paper |
| `src/scene` | The living harbour: light, sky, sea, otters, village |
| `src/data` | Storage, sync, encryption, accounts, couple codes, surprises, the public feed and its outbox |
| `src/content` | Words: 210 daily questions, 20 moods, letters to open when, games, 55 things to do, little gestures |
| `src/lib` | Opening pages (`enter.ts`) and small pure helpers: dates, distance, sunrise, street tiles (`mvt.ts`) and finding the way (`ways.ts`) |
| `src/feel` | Vibration and sounds. Screens call `feel.kiss()`, never the raw APIs |
| `src/theme` | Type and motion constants |
| `modules` | Our own native code, Android only: `quick-key` (scrypt, so a password does not take ten seconds) and `home-screen` (our own widgets: read its README before touching it). After changing it, build again: `npm run build:android` |
| `src/demo` | The pretend couple, her answers, and three pretend couples on the square |
| `workshop` | Our own 3D renderer that makes the otters, the village and the icons |
| `tests` | `unit/` (fast) and `cloud/` (two or more accounts against a local Firebase) |
| `scripts` | Builds the Android file on Windows, makes sounds and paper textures, repairs a library after install |

`@/x` means `src/x`. `#/x` means the project root.

Names worth knowing: `sheet.open(<X/>)`, `slip({...})` and `ask({...})` from
`@/paper/Over` are the only pop-ups. `Roll` is what scrolls on a sheet, and its `foot`
keeps the main button in sight on a small phone. `Sewn`
is the switch. `Keep` is a felt keepsake. `Portrait` is an otter's face, and
`Face` is somebody's picture: their photo if they chose one, or their otter.

## Rules of the code

- Screens read data through hooks from `@/data` (`useList`, `useDoc`, `useMe`,
  `useThem`, `useSession`) and write with `store.put(kind, data)`. Never call
  Firebase from a screen.
- Every kind of document is listed in `src/data/types.ts`. A document has one
  writer whenever possible, so two phones never fight over it.
- `src/content/questions.ts` and `ideas.ts` are append-only: answers refer to positions.
- With every version that people will notice, change `src/content/news.ts`, `features/news/Page.tsx` and `CHANGELOG.md`. Nobody finds
  anything new by themselves: the pop-up, the cards on Home and the flags all come from there.
- Animation code (`'worklet'`) runs on another thread. It may not call ordinary
  functions; work values out beforehand.
- A style with a `transform` counts as changed every time it is worked out. So it never reads a clock that always runs,
  but its own small part of it that sleeps before and after (`year/show/time.ts`).
- In Skia a finished `Picture` ignores the `opacity` of its `Group`, and `data:` addresses do not open on Android
  (`useSkImage` does it). In a browser both look fine.
- Never `x.set(…)` and then `x.get()` in the same breath: on a phone that is still the old value.
- What stands below a heading asks where the heading ends (`useEnd` in `year/show/scenes1.tsx`), and does not guess it
  as a share of the screen.
- What runs for every picture is written plainly: no `const [x, y] = [...]`, no `map` in a loop. On the phone each of them
  costs. And many things that move together are one Skia drawing, not many views (`boards/Carrom.tsx` has the numbers).
- A spring always names its mass (`SPRING` in `src/theme/motion.ts`, or
  `.springify().mass(...)`). The library's default is 4 times heavier than you think.
- Code marked `'widget'` runs in a third place, with no access to anything
  outside its own function, not even a constant in the same file.
- Do not redraw the scene because of a scroll. The page moves natively and the
  sea rests meanwhile. This took scrolling from 15 to 56 frames a second.
- Never use a `TextInput` with `value`. Use `Field` or `PlainField` from `@/paper/forms`: they
  do not lose a letter when the phone is busy. (`start/Code.tsx` is the one exception.)
- Phones are 360 to 450 points wide. Never let widths that are worked out (`100 / 7` percent,
  a third of the screen) wrap: on some phones they add up to a hair too much, and the last
  one falls into the next row. Make real rows, or round down.
- Draw with Skia through `src/scene/Drawn.tsx`, which limits the sharpness.
- A file and its `.web`, `.android` or `.ios` twin must have the same ending
  (`x.tsx` and `x.android.tsx`). Otherwise the bundler silently takes the wrong one.
  And a twin never imports from `./x`: on its phone that is the twin itself.
- A room is only visible when it is declared with `<Tabs.Screen>` in
  `src/app/(rooms)/_layout.tsx`.
- A room is wrapped in `<Room>` (`features/Room.tsx`). While something lies over it, `useList`,
  `useDoc` and `useLive` keep quiet in there, and everything is read afresh when it is in front again.
  So never let something that has to happen in any case depend on a room being up to date.
- The page of the chat is moved by `features/chat/Held.tsx` and by nothing else. No `scrollToEnd` in an
  effect, however good the reason. And if you change how tall a message is (`Slip.tsx`), change `tallOf` in
  `chat/rows.ts` with it: docs/ARCHITECTURE.md, "Chat", tells why.
- Open a page with `enter()` from `@/lib/enter`, and the chat with `toChat()`. After three quick taps
  `router.push` has opened three of them.
- Before something is deleted for good, ask the server itself: `straight` or `getDocsFromServer`, never `getDoc` or
  `getDocs`. The first believes a listener that may have missed something, the second takes "no signal" for "nothing there".
- A test that fails only now and then at GitHub is a clue and not a nuisance. The last one was a real bug.
- Never compare a time that came from the other phone with `Date.now()`. No two phones agree, and what
  depends on it flickers or lies in the wrong order. Go by when you heard it.
- What a list draws gets the same objects and the same functions as long as nothing about them has
  changed (`kept` in `chat/rows.ts`). One function that is new every time redraws every message.
- Nothing is written to the disk letter by letter (`kv.set` waits for it). After a pause is enough.
- What came with the app (`require('x.jpg')`) is a number on phones and an
  object in a browser. Test for a string, not for a number.
- `npm install` runs `scripts/patch-skia.mjs`. It only changes something on the
  Android emulator, which otherwise shows large canvases black or frozen while a
  second one moves. Phones are not affected.
- `ios/` and `android/` are generated from `app.config.ts`. Never edit them.

## Before you say it is finished

`npm run typecheck`, `npm run lint`, `npm test`, and if you touched `src/data`,
`npm run test:cloud`. Then use it the way a person would, by day (`/?h=10`) and
by night (`/?h=22`). `/lab/guest` opens Home straight away with the pretend
couple; `?news=1` as after an update, `?young=3` as a couple three days old, `?go=year%3Fy%3D2026` straight into the show.

---

# Expo rules

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo SDK, Expo Services, or React Native API:

1. Run `npx @expo/agent-cli docs:search <query>`.
2. If the CLI can't find docs for this SDK, use the major version of `expo` in `package.json` to fetch `https://docs.expo.dev/versions/v<major>.0.0/`.
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Expo Services

- Use Expo Build (`eas build`, formerly EAS Build) to build and sign the app in the cloud without local Xcode or Android Studio.
- Use Expo Submit (`eas submit`, formerly EAS Submit) to submit builds to the app stores.
- Use Expo Update (`eas update`, formerly EAS Update) to ship over-the-air updates.

Run EAS CLI as `bunx eas-cli <command>` in Bun projects or `npx eas-cli@latest <command>` otherwise. Use that form wherever the docs show `eas <command>`.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library, run `npx @expo/agent-cli status` to learn whether the app is compatible with Expo Go or needs a development build.
- Install packages with `npx @expo/agent-cli install <package>`, never with npm, yarn, pnpm, or bun add. It resolves SDK-compatible versions.
- Before you declare a task done, run `npx @expo/agent-cli typecheck` and `npx @expo/agent-cli lint`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies.

<!-- BEGIN EXPO AGENT CLI MANAGED BLOCK -->
<!-- Generated by `npx @expo/agent-cli agents:setup`. Everything inside the markers is overwritten on the next run. -->

## Commands

For the operations listed below, use `@expo/agent-cli` in place of the equivalent commands elsewhere in this file or in loaded skills. Use `bunx` instead of `npx` when `bun.lock` is present.

- `npx @expo/agent-cli status` — the SDK version, the native directories, whether Expo Go can run the app, and suggested next steps
- `npx @expo/agent-cli install <pkg>` — install a package at the version this SDK wants, and report what it changes natively. `install --fix` repairs incompatible versions.
- `npx @expo/agent-cli dev --ios` (or `--android` or `--web`) — get the app onto a device: it prints the plan, then runs it, and builds only when the project needs a build. Add `--plan` to print the steps without running them.
- If Metro is running when you add a platform-specific file (such as `*.web.ts`) or add, edit, or remove Metro config, run `npx @expo/agent-cli dev:stop` and repeat the original dev or start command before checking the app.
- `npx @expo/agent-cli smoke --ios` (or `--android`) — the gate before you are done: the dev server bundles, the app is up, and nothing threw. It also saves a screenshot of the app and prints its path; open it to check what the screen shows.

For everything else, run `npx @expo/agent-cli help workflow`: the other commands in order, the exit codes, and the `--json` contract. `npx @expo/agent-cli help <command>` gives the options and examples of one command.

## Expo docs

- `npx @expo/agent-cli docs:search <query>` detects the project’s SDK, downloads missing docs, and returns ranked matches with local file paths and line numbers.
- `npx @expo/agent-cli docs:sync` downloads or refreshes the docs without a search.

Both commands print the docs root and the selected SDK’s API reference directory. Skip other SDKs under `versions/`. Prefer local files over web requests. For `https://docs.expo.dev/<path>.md`, open `<path>.md` under the docs root.

## Devices

Each worktree gets its own device: `dev` and `smoke` create or reuse a simulator or emulator bound to this worktree, and `navigate` and the `runtime:*` commands use that device. Agents in parallel worktrees do not share one.
Run `npx @expo/agent-cli dev --ios` (or `--android`) before `navigate`, `runtime:reload` or `runtime:stop`, or they refuse with `NO_BOUND_DEVICE` and name the command. Never boot, shut down or delete a simulator named `agent-cli …` yourself, and never kill an emulator instance started with `-read-only`; it may be bound to another worktree.

## Expo skills

For work on Expo apps or Expo Services, start with the `expo-overview` skill. If unavailable, ask the user whether to run `npx @expo/agent-cli agents:setup` to install Expo skills for their user account. Then read any relevant package skills listed below.

<!-- BEGIN EXPO PACKAGE SKILLS -->

## Package skills

Before using or modifying a package listed below, read its relevant skill for package-specific guidance.

| Package | Skill | Read |
| --- | --- | --- |
| expo-sqlite | expo-sqlite | [node_modules/expo-sqlite/skills/expo-sqlite/SKILL.md](node_modules/expo-sqlite/skills/expo-sqlite/SKILL.md) |

Run `npx @expo/agent-cli skills:sync` after changing dependencies to refresh this index. Run `npx @expo/agent-cli skills:list` to see available package skills.

<!-- END EXPO PACKAGE SKILLS -->

Commands end with a `Suggested next:` section — suggested follow-up commands, not required steps. Run one only when it serves your current goal.

## Feedback

If an Expo tool, skill, or doc leaves you guessing, forces a workaround, or gives incorrect guidance, offer to send feedback with `npx @expo/agent-cli feedback`.

Never include secrets or personal data. Show the user the message and get their consent before sending. If they decline, do not ask again this session.

<!-- END EXPO AGENT CLI MANAGED BLOCK -->
