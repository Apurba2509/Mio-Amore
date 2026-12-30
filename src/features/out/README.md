# Outside the app

Widgets, notifications, and what the app does while it is closed.

| File | Job |
| --- | --- |
| `box.ts` | The paint box: letters, paper, otters, wool, tape, and a sheet to paint on. Without the graphics chip, because an iPhone forbids it in the background |
| `paint.ts` | Paints a widget as a picture: days, ticket, stamp, prints, note. Each one upright and wide. Also a face for a notification |
| `boards.ts`, `tables.ts` | The game that is lying open, as it lies there. One painter for each game. Paper boats: only what you have found out about theirs, because people look at each other's home screens |
| `turns.ts` | When a page is turned: midnight, dawn, dusk. Pure, tested for every half hour |
| `hang.ts` | Works out what each widget shows now and in the next twelve days, paints only what is not painted yet, for the exact size it has, and hangs it up |
| `names.ts`, `Widgets.android.tsx`, `Widgets.ios.tsx` | The names, and the way to each kind of phone. On Android the frames are ours: `modules/home-screen` |
| `pin.ts` | Asks the phone to hang one up, from "On your home screen" in your room (`you/Wall.tsx`) |
| `cards.ts` | What a notification says. Pure, tested in `tests/unit/cards.test.ts` |
| `Note.android.tsx` | The layout of a notification on Android: their otter's face, what they said, something to give back |
| `ring.ts` | Channels, sounds, reminders the phone keeps by itself, showing cards |
| `reminders.ts` | Which dates deserve a reminder, and when, and the one on 18 December: "Our 2026 is ready". Pure, tested |
| `wake.ts` | Runs when the phone wakes the closed app, or when the other phone knocks |
| `push.ts` | The knock: "something came", never what. Does nothing until there is an Expo project |

Signing out and breaking up have to undo all of this: `../forget.ts` stops sharing the place, cancels the
reminders, clears the lock screen, takes the widgets down and empties the caches. Whatever
you add out here that knows something about the two of them, add it there too.

The way of a kiss when the app is closed:

```
their phone: store.put('touch') ─▶ sealed ─▶ Firestore
                     └─ knock (only if set up) ─▶ Expo ─▶ Google or Apple ─┐
your phone:  every 15 minutes or so, or at once after a knock ◀────────────┘
             wake() ─▶ reads and unseals ─▶ cards.ts ─▶ ring.ts ─▶ your lock screen
                    ─▶ sends what was waiting ─▶ reminders ─▶ widgets
```

A widget must never look broken, whatever happens. What was tried on a phone, and has to stay true:

- hung up before the app was ever opened: paper, two otters, "Open Mio Amore once"
- the app killed, no connection, the phone restarted, the app updated: the last picture stays or comes back
- midnight and dusk with the app dead: the page turns (`Wall.kt` sets a clock that does not wake the phone)
- made larger or smaller: the closest picture at once, the exact one a few seconds later
- dark mode: the paper lies in the shade, a night picture does not
- a tap on the heart: a kiss leaves, and the app stays closed
- signed out: nothing personal is left

To see all pictures in every shape: `/lab/out` in the browser. After changing how one is
painted, raise `LOOK` in `hang.ts`, or phones keep the old pictures. The samples in the
phone's list of widgets come from the same page: `scripts/samples.py` says how.

A trap we fell into: on Android `./Widgets` *is* `Widgets.android.tsx`. A file like that must
not import anything from its own name, or it turns in circles.

Rules:

- Nothing private ever goes into a push. The phone writes its own notifications.
- One card for each sort of thing, replaced instead of stacked.
- Everything respects the switches in "Notifications", quiet hours and "Say who
  and what".
- A message comes with their photo if they chose one. A kiss or a mood always comes with
  their otter, because the otter can make the face for it.
- The pretend couple never rings and never gets on a widget.
- `/lab/remind` rings in 8 seconds.
