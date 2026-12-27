# home-screen

Our own widgets, Android only. Small on purpose: a widget must never look broken,
and it has to work while the app is asleep, without a connection, and right after
the phone was restarted.

- **The app paints** (`src/features/out/paint.ts`) and writes the pictures into
  `folder()`. Then it hands over a plan with `hang(name, plan)`: which picture from
  which moment on, in which shapes.
- **`Wall.kt` shows** the page that belongs to this moment, in the shape closest to
  the size the widget has. It turns the page by itself (midnight, sunset) without
  waking the phone, and draws again after a restart or an update.
- **Paper lies underneath**, always. `layout/wall_first.xml` is there before anything
  of ours has run, so nobody ever sees their wallpaper through an empty widget.
- **Pixels, not addresses.** The launcher gets the picture itself. If it had to fetch
  a file from us, many phones would refuse to wake the app, and show nothing.
- **A heart sends a kiss** with the app closed. The widget says so at once, and the app's own
  background task takes the kiss along (`takeKisses`). The same task paints anew when a
  widget gets another size.
- **Dark mode** is the phone's own (`values-night`): the paper lies in the shade.

`frames()` tells the app what hangs there and how large, so it can paint for exactly
that size. `canPin()` and `pin(name)` offer one from inside the app.

A new kind needs: a class in `Frames.kt`, a line in `Wall.KINDS`, a receiver in the
manifest, `res/xml/wall_x.xml`, two strings, and `res/drawable-nodpi/widget_x.jpg`.
