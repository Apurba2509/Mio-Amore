# Outside the app

Widgets, notifications, and what the app does while it is closed.

| File | Job |
| --- | --- |
| `paint.ts` | Paints a widget, or an otter's face for a notification, as a picture. Without the graphics chip, because an iPhone forbids it in the background |
| `Widgets.android.tsx`, `Widgets.ios.tsx` | Four empty frames that show such a picture. Names must match `app.config.ts` |
| `hang.ts` | Works out what each widget should show, paints only what changed, hangs it up |
| `cards.ts` | What a notification says. Pure, tested in `tests/unit/cards.test.ts` |
| `Note.android.tsx` | The layout of a notification on Android: their otter's face, what they said, something to give back |
| `ring.ts` | Channels, sounds, reminders the phone keeps by itself, showing cards |
| `reminders.ts` | Which dates deserve a reminder, and when. Pure, tested |
| `wake.ts` | Runs when the phone wakes the closed app, or when the other phone knocks |
| `push.ts` | The knock: "something came", never what. Does nothing until there is an Expo project |

The way of a kiss when the app is closed:

```
their phone: store.put('touch') ─▶ sealed ─▶ Firestore
                     └─ knock (only if set up) ─▶ Expo ─▶ Google or Apple ─┐
your phone:  every 15 minutes or so, or at once after a knock ◀────────────┘
             wake() ─▶ reads and unseals ─▶ cards.ts ─▶ ring.ts ─▶ your lock screen
                    ─▶ sends what was waiting ─▶ reminders ─▶ widgets
```

Rules:

- Nothing private ever goes into a push. The phone writes its own notifications.
- One card for each sort of thing, replaced instead of stacked.
- Everything respects the switches in "What may ring", quiet hours and "Say who
  and what".
- The pretend couple never rings and never gets on a widget.
- `/lab/out` shows every picture side by side. `/lab/remind` rings in 8 seconds.
