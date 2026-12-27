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
| Moving between rooms | Five keepsakes on a shelf, sewn on with red thread | `Dock` |
| The two of you | Marbled paper that no other couple has | `Marble`, `Endpaper` |
| Being connected in chat | A string that hangs between two tins, and trembles when somebody speaks | `chat/Strung.tsx` |
| A message to be found later | A folded note you open with a tap | `chat/Slip.tsx` |
| A drawing | Wool on paper, drawn again before your eyes | `chat/Ink.tsx` |
| The album | A book with a page for every month | `memories/Spread.tsx` |
| A letter | An envelope with a wax seal you break yourself | `memories/Envelope.tsx` |
| Reasons why you | A jar, drawn one at a time | `together/Jar.tsx` |
| Games | A quilt, pompoms, felt faces, a drawing pad, two rows of cards | `src/games/boards` |
| The map | Streets on cotton paper, two felt faces, a red thread along the real way | `src/features/map` |
| A short film | A strip of film with its holes | `piazza/Film.tsx` |
| A couple on the square | A window with a curtain: open, or you knock | `src/app/couple/[id].tsx` |
| You, and your settings | A passport, and under it a table of contents with dotted lines | `src/app/you.tsx`, `you/Passport.tsx` |
| On or off | A sewn button pushed through its buttonhole | `Sewn` |
| The app, locked | The closed book, in your own marbled paper | `you/Lock.tsx` |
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
- Everything loops only while it can be seen (`useAwake`), and slower when "calm"
  or the phone's reduce-motion setting is on.
- **Smooth first.** The page scrolls natively; the sea rests while it moves and
  the page carries a still copy of the torn edge (`HeldEdge`). At the top the
  living foam takes over again.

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
