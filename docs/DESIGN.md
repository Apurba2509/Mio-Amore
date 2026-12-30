# The look and the feel

## The idea

**A tiny handmade seaside, lit by your real sky.** Two needle-felted otters (they
hold hands so they do not drift apart) in a miniature Italian harbour. Below it
lies the page: real paper with real things on it.

By day the page is cotton paper on a table by the window. Once the lamps come on
it becomes a black-page photo album read by candlelight. It follows the actual
sunrise and sunset where the phone is.

## What we never do

Apurba turned down the first version for looking generated. So: no purple, no
gradients as decoration, no rows of equal rounded cards, no pills, no glass, no
neon, no stock icons as decoration, no emoji as interface, no "Welcome back!".

## Every kind of thing is its own object

| Information | Object | Where |
| --- | --- | --- |
| Who somebody is | A passport photo: their own, or their otter's. Where a feeling shows (moods, games, the harbour) it is always the otter, because a photo cannot blush | `Face` |
| How somebody feels | A postage stamp with their portrait, postmarked with the time | `Stamp`, `Postmark` |
| Today's question | A message in a bottle | `Bottle` |
| Something coming up | A ticket with a stub | `Ticket` |
| A photo | A print, taped in. Tapped, that same print lifts off the page and comes closer; swiped, it falls back into its place | `Print`, `Tape`, `lift()` in `Lift.tsx` |
| How you are | Twenty faces of your own otter | `sheets.tsx`, faces in `casting.ts` |
| An answer | Letter paper; both letters unfold together | `LetterPaper`, `sheets.tsx` |
| Choosing a day | A calendar, ringed with a red pencil | `Calendar` |
| Who it is for | A luggage tag that turns over: both of us, or just me | `ForWhom` in `forms.tsx` |
| A choice of words | The chosen word is underlined with thread | `Pick` in `forms.tsx` |
| The main button | An old Italian label with scooped corners | `Label` |
| A quiet action | Words underlined with a running stitch | `Stitched` |
| A message from the app | A slip of paper hanging from tape | `slip()` in `Over.tsx` |
| A larger choice | A torn sheet sliding up | `sheet.open()` |
| A sheet with more below | The paper goes on under a seam, and the button stays in sight | `Roll` and its `foot` |
| Moving between rooms | Five keepsakes on a shelf, sewn on with red thread | `Dock` |
| The two of you | Marbled paper that no other couple has | `Marble`, `Endpaper` |
| How far a message has come | One tick, two ticks, blue, drawn with a fine pen while you watch | `chat/Ticks.tsx` |
| Being connected in chat | A string that hangs between two tins, and trembles when somebody speaks | `chat/Strung.tsx` |
| A message to be found later | A folded note you open with a tap | `chat/Slip.tsx` |
| A drawing | Wool on paper, drawn again before your eyes | `chat/Ink.tsx` |
| The album | A book with a page for every month | `memories/Spread.tsx` |
| A letter | An envelope with a wax seal you break yourself | `memories/Envelope.tsx` |
| Reasons why you | A jar, drawn one at a time | `together/Jar.tsx` |
| Games | Boxes on a wooden shelf, with their names on the front edge | `together/Cupboard.tsx` |
| In the boxes | Embroidered wood with buttons, a sewn cloth, knitted gloves that show a number, boats folded from letter paper, a rope over the harbour, a strip folded twice, a quilt, wool in glass tubes, felt faces, a drawing pad | `src/games/boards` |
| Something to celebrate | Rockets sewn into the sky: every spark is a stitch | `scene/Fireworks.tsx` |
| What is in front of you right now | Two taped prints, one under a thin striped cloth | `home/Glance.tsx` |
| Things you could do | A pile of cards: right is yes, left is not now | `together/Deck.tsx` |
| A year | A small red book that opens, and one falls into it. Every page is a sheet of coloured paper with a torn edge, says one thing, and shows it instead of telling it: messages are two towers of notes, kisses fly over the water, photos hang on a line | `year/show` |
| What runs through a year | One needle with a thread. It sews itself through every page, and is never cut | `year/show/thread.tsx` |
| A year of two who have just met | A calendar leaf with crosses over their few days, instead of an almost empty map | `Leaf` in `scenes1.tsx` |
| Something new in the app | A small newspaper page, once. Then cards on Home, and little flags on the boxes | `features/news` |
| The first weeks | A sheet for eight stamps, postmarked with the day | `home/Firsts.tsx` |
| The way to the map | A folded map on Home, with a face or an empty ring for each of you. It is always there: whoever has never shared a place would not find the map otherwise | `home/MapScrap.tsx` |
| The map | Streets on cotton paper, two felt faces, a red thread along the real way | `src/features/map` |
| A short film | A strip of film with its holes | `piazza/Film.tsx` |
| A couple on the square | A window with a curtain: open, or you knock | `src/app/couple/[id].tsx` |
| You, and your settings | A passport, and under it a table of contents with dotted lines | `src/app/you.tsx`, `you/Passport.tsx` |
| On or off | A sewn button pushed through its buttonhole | `Sewn` |
| The app, locked | The closed book, in your own marbled paper | `you/Lock.tsx` |
| The top of a page that scrolls | A strip of the same paper behind the clock and battery, soft at its lower edge | `UnderClock` |
| Widgets | The bay in the light of the hour, a ticket, a stamp, a taped print | `out/paint.ts` |

Objects lie a little crooked, lift when touched and straighten slightly
(`Press`). Shadows fall away from the window, so they change side with the sun
(`rest`).

## Colour

`src/paper/palette.ts`. Cotton `#F7EEE2`, album `#211718`, cherry `#B0223C` for
the one thing that matters, and five card colours: cream, blush, butter, sage,
marina. `tests/unit/readable.test.ts` checks every ink on every paper, and the
words on the sky for every six minutes of the day. The sky picks its own ink:
cream or deep, whichever reads better (`inkOn` in `src/scene/light.ts`).

## Type: four voices, one job each

- **Molle** signs, like the sign over a shop: greetings, the logo.
- **Yeseva One** announces. It is named after "Yes, Eva": two people agreeing.
- **Alegreya Sans** explains.
- **La Belle Aurore** is only ever a person's own handwriting. The app itself
  never speaks in it.

## The mark

A heart that is also an otter: `src/paper/mark.ts`. One colour. Notifications,
themed icons, wax seals, name plates.

## Light

The miniatures are photographed once, with four lamps recorded separately (soft,
left, right, back). `src/scene/light.ts` says how bright and what colour each
lamp is at every hour, and a shader (`RELIT`) lights them live. That is how the
same otter stands in morning sun and under string lights. Wool is stored as
masks, so any coat or scarf colour works.

Drag the sun to see another hour. `/?h=17.2` holds an hour while building.

## The marbled paper

`src/paper/Marble.tsx`. Real marbling mathematics: drops of ink push each other
aside, combs are drawn through them, and to find a point's colour every stroke is
undone. The couple's id decides the pattern and their two colours are the inks.
On Home, scrolling to the end draws the combs through it, and a finger can stir.

## How things move

- Springs and timings: `src/theme/motion.ts`. Use those, not new numbers.
- Things travel instead of swapping. The opening picture's paper slides down and
  becomes the page (`src/features/Opening.tsx`). A kiss flies from the page and
  lands on the other otter, who reacts.
- **A page is never built while it slides.** `useArrived()` (`src/lib/arrived.ts`)
  says when it has come to rest; lists and maps wait for it. The page underneath
  stays alive (`STAYS` in `src/app/_layout.tsx`), so going back is a slide too and
  the sea never turns black.
- **Two pages never lie readable over each other.** The old one leaves first
  (`turn` in `Start.tsx`).
- **No canvas is seen before its first picture.** Until then it is a black hole.
  `Marble` lays a blank sheet over itself, and says when it is ready (`onReady`).
- A list that has to measure first (`FlashList`) is shown once it is in place.
- Everything loops only while it can be seen (`useAwake`), and slower when "calm"
  or the phone's reduce-motion setting is on.
- **Smooth first.** The page scrolls natively; the sea rests while it moves and
  the page carries a still copy of the torn edge (`HeldEdge`). At the top the
  living foam takes over again.

How to check it: film the emulator (`adb shell screenrecord`), take the film apart
into single pictures and look at every one between two pages. Most of the rules
above were found that way, not one of them by simply using the app.

## Things that hang, stand or float

Nothing may hang from thin air. The string lights are tied to the yellow house,
the lamp post and the nearest house that has really arrived (`festoon` in
`src/scene/harbour.ts`; `tests/unit/harbour.test.ts` checks every stage of the
village). Add the same kind of check when you add something that hangs.

## Outside the app

A widget and a notification are seen more often than any screen, so they get
the same care. They are painted whole, as pictures, with our own letters and
otters (`src/features/out/paint.ts`; see them all at `/lab/out`). The number of
days stands in the sky of the bay, in the light of that hour. A notification
shows your person's otter making the face that belongs to it.

## Words

Short, warm, plain, a pinch of Italian in greetings only. Never blame, never
nag. Good: "Amore has answered. Yours opens them both." Bad: "Don't break your
streak!"
