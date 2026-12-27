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
- `gone: 1` is a deletion that still has to reach the other phone.
- `me: 1` syncs only to the author's own account. The partner never gets it.

## Encryption

- Each account makes an X25519 key pair on the phone. Two partners each combine
  their own private key with the other's public key and arrive at the same couple
  key (HKDF, bound to the couple's id). It is never sent.
- Documents, files and live data are sealed with AES-256-GCM. The document's id
  is part of the seal, so a sealed box cannot be moved to another place.
- The private key is backed up in a vault only the password opens (scrypt). The
  server never sees the password, only a value derived from it that cannot open
  the vault.
- **Forgotten password:** a phone that still holds the key repairs the vault by
  itself. Otherwise the recovery code opens it. Failing both, the partner is
  asked "is this really them?" and hands over the old keys.
- What the server can see: who is paired with whom, when documents change and how
  big they are. Not what they say, nor what kind they are.

## Becoming a couple

1. Signing up makes an 8-letter code (no 0/O, 1/I/L or U). `codes/{code}` holds
   the name, the otter and the public key.
2. The other person enters it and sees whose it is before confirming.
3. `join()` writes the couple, both `members/{uid}` documents and the removal of
   the code in **one** transaction. `members/{uid}` can only be created once, so
   nobody can be in two couples, even if two codes are entered at the same moment.
4. The first phone hears about it through its own `members` document.
5. Leaving: either phone can end it. The shared space on the server is emptied;
   both phones may clean up, and it does not matter who is first. Each person
   keeps what they wrote themselves, and what the other wrote leaves the phone.

The rules that enforce all this are in `firestore.rules`, with comments.

## The shell of the app

`src/app/_layout.tsx` holds what lies over every page, in this order: pages,
`Life` (no picture, see below), the lifted photo, the celebration when two people
become a couple, sheets and slips, hearts and confetti, and the lock.

- **`Life`** wakes the session, starts the pretend partner, hears what arrives
  (`arrivals.ts`), keeps waiting posts moving, and connects the app with the
  world outside it.
- **Signed out**, `(rooms)/_layout.tsx` shows `Start`. An account can begin on
  this phone only (no email) and become a real one later without losing anything
  (`session.keep`).
- **The scene** is drawn by one Skia canvas for the bay and one for the sea.
  `scene/clock.ts` decides whether it moves: `useAwake()` is false when another
  page, a sheet or the lock covers it.

## Chat

`chat/rows.ts` (pure, tested) turns documents into rows: days, groups, quotes,
reactions, unread marks. A photo or voice note is stored as a blob and shown at
once from the phone. "Later" sends a message through `gifts.ts`, so it does not
exist on the other phone before its time. Drawings are kept as strokes, not as
pictures: small, sharp at any size, and they draw themselves again.

## The map

- **Tiles** come from OpenFreeMap as vectors and are coloured by us
  (`features/map/style.ts`). MapLibre draws them on phones, `maplibre-gl` in the
  browser; `PaperMap` hides the difference.
- **The way** is found on the phone. `lib/mvt.ts` reads the same tiles, `lib/ways.ts`
  makes a net of streets out of them and searches it (A*), by foot, bicycle or
  car, with one-way streets, stairs and speeds. So there is no route service, no
  cost, and nobody is told where you two are. Compared with a real route service
  in Florence the ways were 1 to 24 percent longer.
- **Limits:** there is no traffic, no opening hours, and a very long way (another
  city) shows distance and direction instead.
- **Sharing** goes through `live.ts`, sealed. It starts with a tap, has an end,
  and on Android keeps running in the pocket with a visible notification.

## Games

A game is a `game` document (who starts, a seed) and `move` documents. The whole
state is worked out from the moves (`games/rules.ts`, pure, tested), so both
phones always agree and nothing can be lost. A new game needs a state, a `play`
function that refuses wrong moves, and a board in `games/boards/`.

## The square

Everything here is public on purpose or for followers, and nothing private can
reach it: other documents, other rules, other files. A post is written to the
**outbox** first and is in your feed in the same moment. `piazza.place()` sends
the files in pieces that are never written twice, and the post itself last, so
nobody meets half a film. `tests/cloud/outbox.test.ts` cuts the connection in the
middle and starts the app again. Films are at most 20 seconds and made small on
the phone (about 3 MB), because they travel through Firestore like photos do.

## Outside the app

Widgets, notifications and the closed app: [src/features/out/README.md](../src/features/out/README.md).

## Tests

- `tests/unit` (60): encryption, store, dates, readable colours, the village, the
  marbled paper, reminders, chat rows, street tiles and ways, game rules, what
  notifications say. A few seconds.
- `tests/cloud` (34): real accounts on a local Firebase. Signing up, codes, two
  people entering codes at once, syncing, offline, breaking up, lost passwords,
  a phone-only account that becomes a real one, surprises that must not leak,
  interrupted uploads and posts, and the public feed as seen by a nosy stranger.
  `tests/browser.ts` makes Node use Firebase's browser build, because its Node
  build sometimes misreads messages and reports "client is offline".
  Timed surprises are read with a one-off request (`gifts.ts` says why): on a
  standing connection the rules take the time when that connection was opened.

## Known limits

- **iPhone builds have never been tried.** The code is there for both, but only
  Android and the browser have been seen running.
- Photos, voice notes and films travel in Firestore pieces. Simple and free for
  two people, but for many users Firebase Storage would be the better place.
- Without an Expo project there are no instant notifications. The phone looks for
  news by itself now and then: see [SETUP.md](SETUP.md).
- Android repaints widgets when you leave the app and when the closed app is
  woken, so just after midnight the number of days can be a little late.
- Reports from the square are stored but nobody has a page to read them yet.
