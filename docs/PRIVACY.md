# Privacy

Mio Amore is an app for two people. This page says in plain words what it keeps,
where, and who can read it. It describes the app as it is in this repository, version
1.1. If the app changes, this page changes with it, and the history of this file shows how.

## In short

- What the two of you share is encrypted on your phones before it leaves them. Whoever
  runs the server cannot read it.
- No advertising, no trackers, no analytics. Nothing is sold or given away.
- You can erase everything yourself, inside the app, at any time.

## What only the two of you can read

Messages, photos (also the one of every day), films, voice notes, letters, drawings, dates, answers, moods, wishes,
what you said to the cards with things to do, games, notes for the home screen, and where you are. They are sealed on the phone
(AES-256-GCM) with a key that only your two phones know. The server keeps sealed
envelopes. What you mark as yours alone is sealed with a key that only you have.

**"Our 2026"**, the show of your year, is counted on your phone from what lies there anyway. Nothing of it is
sent anywhere, not even sealed. The poster at the end has only numbers and your two names on it, never anything
that you wrote and none of your photos, and it leaves the phone only if you share it yourself.

**Which version of the app you have** goes to your partner's phone, sealed like everything else, so that it can
say when one of you is behind.

**Where you are** is only shared while you have switched it on, only with your partner,
and it stops by itself. Only the latest place is kept, not where you have been.

## What the server knows

- **Your email address**, to sign you in. Your password never leaves your phone. The
  server gets a value made from it that cannot open your envelopes.
- That the two of you belong together, and when something was sent and how big it was.
  Not what it was. Whether a message has arrived or been read (the ticks in the chat) is
  sealed as well: only your partner sees it.
- Until somebody has joined you: the name and the otter you chose, for whoever enters
  your code. The code goes as soon as it is used, and with your account if you erase that.
- **On the square** (la piazza): whatever you put into your window yourselves, that is
  names, photos, films, words, comments and hearts. This part is not sealed, because other
  people are meant to see it. Only couples you let in see your posts, unless you open the
  window for everybody. Your own photo is only shown there if you say so.
- If you report a post: what you reported and why, so that somebody can look at it.

## Who else is involved

| Who | What for | What they get |
| --- | --- | --- |
| Google Firebase | Accounts, and the sealed envelopes. The database is in Mumbai, India. Google may handle sign-ins in other countries | What is listed above |
| Expo and Google (Firebase Cloud Messaging) | A silent knock when something has arrived | An address for your phone. Not who sent what, and no words |
| OpenFreeMap | The map | Like any website: your internet address, and which part of the map is shown. Not your names, and not that it is you two |

The way from one of you to the other is worked out on the phone, so nobody is asked for it.

## What the app asks your phone for

Always only when you use it: the camera (a photo, a code to scan), your photos (the ones
you choose), the microphone (while you hold the button), your place (while you share it),
notifications, and your fingerprint or face if you want a lock. The app only hears "yes"
or "no" from the lock, never the fingerprint itself.

## How long it stays, and how to erase it

It stays until you take it away.

- **Go out on this phone** removes everything from the phone. The sealed copy on the
  server stays, so that you can come back.
- **Break up** (your room, at the bottom) deletes everything the two of you shared, no matter who
  wrote it: from the server, from your phone at once, and from the other phone as soon as it is
  online. Your window on the square is taken down. What stays on your phone is what you kept only
  for yourself. Nothing of it can be brought back, and nobody you are with later ever gets it.
- **Erase my account** (your room, your place) removes your account and all that is in
  it: from the phone, from the server, and what you wrote or liked in other people's
  windows. This happens at once and cannot be undone.

If you cannot get into the app any more, write to us as described below.

## Children

The app is made for couples. It is not meant for children under 13, or under the age at
which people in your country may agree to such things themselves.

## Questions

Write to the address on the app's page in the store, or open a question at
<https://github.com/Apurba2509/Mio-Amore/issues>. That place is public, so please do not write
anything private there.

*Last changed: 28 December 2026*
