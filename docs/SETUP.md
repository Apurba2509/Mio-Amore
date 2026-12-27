# From this folder to two real phones

What only the owner of the app can do, in the order that makes sense. Everything
else is already prepared. Each step works without the ones after it.

| Step | What it brings | Costs money? |
| --- | --- | --- |
| 1. Android file | The app on an Android phone, with a pretend partner | No |
| 2. Firebase | Signing up, the couple code, everything shared for real | No, within the free plan's daily limits |
| 3. Expo and push keys | Notifications within seconds instead of within a quarter of an hour | No |
| 4. iPhone | The app on an iPhone | Yes: Apple's developer membership |
| 5. Stores | Anybody can install it | Yes: Apple's membership, and a one-time fee at Google |

Prices and limits change, so look at the current ones before deciding.

## 1. On your Android phone

`builds/mio-amore-release-arm64-v8a.apk` is a finished app file. Send it to the
phone, open it, and allow installing from that source when the phone asks. It
runs without any account: choose "Just look around".

To make a new one after changing something: `npm run build:android` (Android
Studio has to be installed).

This file is signed with a test key. Good for trying, not for a store.

## 2. Firebase: accounts, codes, sharing

1. Go to https://console.firebase.google.com and make a project. Analytics is
   not needed.
2. **Build, Authentication, Get started**, then switch on **Email/Password**.
3. **Build, Firestore Database, Create database**. Choose the region closest to
   you (it cannot be changed later) and start in *production mode*.
4. **Project settings, Your apps, Web** (the `</>` sign). Register an app. It
   shows a few values.
5. Copy `.env.example` to `.env` and fill them in.
6. Publish the rules that protect everything:

   ```
   npx firebase-tools@14 login
   npx firebase-tools@14 deploy --only firestore --project YOUR-PROJECT-ID
   ```

7. Build again (step 1) and sign up. The code you get is what the other phone
   enters.

The values in `.env` are names, not secrets. What protects people is
`firestore.rules` and the fact that everything private is sealed on the phone.

Good to know before many people use it: photos travel as pieces inside
Firestore. That is free and simple, but every piece counts as a write. If the
app grows, moving `src/data/blobs.ts` to Firebase Storage is the first thing to
do (it needs the paid plan).

## 3. Instant notifications

Without this step the phone looks for news by itself: Android about every
quarter of an hour, iPhones when they feel like it. With it, the other phone
gives a silent knock, and the news is there within seconds. The knock says only
"something came". What it was is fetched and unsealed on the phone itself.

1. Make a free account at https://expo.dev, then in this folder:

   ```
   npx eas-cli@latest login
   npx eas-cli@latest init
   ```

   Put the project id it shows into `.env` as `EAS_PROJECT_ID`.
2. In Firebase: **Project settings, Your apps, Android**. Register
   `com.mioamore.app`, download `google-services.json` into this folder, and add
   `GOOGLE_SERVICES_JSON=./google-services.json` to `.env`.
3. In Firebase: **Project settings, Service accounts, Generate new private key**.
   Give that file to Expo with `npx eas-cli@latest credentials` (Android,
   production, Google Service Account, push notifications). This file **is** a
   secret: never put it into the repository.
4. Build again.

For iPhones Expo makes the push key by itself during step 4.

## 4. iPhone

An iPhone app can only be built on a Mac or by Expo's build service, and only
signed with a paid Apple developer membership. With the membership, no Mac is
needed:

```
npx eas-cli@latest build --platform ios
```

It asks for everything it needs. The iPhone version has never been run yet, so
expect a round of small corrections. What to look at first: the widgets
(`src/features/out/Widgets.ios.tsx`), notifications, and location while the
phone is in a pocket.

## 5. The stores

Before that:

- **The name.** "Mio Amore" is also a well-known bakery chain in Kolkata. For
  the two of you that does not matter. Before publishing, check whether the name
  is free to use for an app, or change it in `brand.json` (one place, everywhere
  at once).
- **A real signing key** for Android, made and kept by Expo
  (`npx eas-cli@latest build --platform android`). Never lose it.
- **A privacy page** on the web, which both stores ask for. "Who can see what"
  in the app (`src/features/you/sheets.tsx`) says it in plain words already.
- **Somebody who reads reports.** On the square people can report a post or a
  couple. Reports land in the `reports` collection in Firestore. The stores
  expect them to be looked at within a day or so, and there is no page for that
  yet.
- Erasing an account from inside the app, which both stores require, is there:
  Your room, Your place, Erase my account.
