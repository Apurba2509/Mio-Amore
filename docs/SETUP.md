# From this folder to two real phones

What only the owner of the app can do, in the order that makes sense. Everything
else is already prepared. Each step works without the ones after it.

| Step | What it brings | Costs money? | For this project |
| --- | --- | --- | --- |
| 1. Android file | The app on an Android phone | No | Ready: `builds/` |
| 2. Firebase | Signing up, the couple code, everything shared for real | No, within the free plan's daily limits | **Done**: `mio-amore-755c2`, database in Mumbai, rules published |
| 3. Expo and one push key | Notifications within seconds instead of within a quarter of an hour | No | **Done** on 28 December 2026 |
| 4. iPhone | The app on an iPhone | Yes: Apple's developer membership | Set aside |
| 5. Google Play | Anybody can install it | Yes: a one-time fee at Google | Prepared: `eas.json` |

Prices and limits change, so look at the current ones before deciding. Amazon (AWS) is
not needed for anything.

## 1. On your Android phone

`builds/mio-amore-1.1.2.apk` (or whatever the newest version is, also under Releases) is a finished app file. Send it to both
phones, open it, and allow installing from that source when the phone asks. It
already talks to the real Firebase project from step 2:

- The first one taps **Begin**, signs up, and gets a code of eight letters.
- The other one taps **They gave me a code**, signs up, and enters it.

Without any account it also runs: choose "Just look around".

To make a new one after changing something: `npm run build:android` (Android
Studio has to be installed). At the end it says which server the app talks to, and it
delivers nothing if the one in `.env` did not make it into the app.

It builds in `C:\ma`, a copy that is only a workbench (about 16 GB). You can delete that folder
whenever you like: nothing in it is needed, and the next build makes it again. That one then
takes half an hour or more instead of a quarter.

This file is signed with a test key. Good for trying, not for a store.

## 2. Firebase: accounts, codes, sharing

1. Go to https://console.firebase.google.com and make a project. Analytics is
   not needed.
2. **Build, Authentication, Get started**, then switch on **Email/Password**.
3. Look at `location` in `firebase.json`. It says `asia-south1` (Mumbai). Change it
   to the region closest to you **before step 6**: the database is created there and
   cannot be moved later. Without that line the tool quietly picks the USA.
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
quarter of an hour. With it, the other phone gives a silent knock, and the news is
there within seconds. The knock says only "something came". What it was is fetched
and unsealed on the phone itself.

1. *Done for this project.* A project at https://expo.dev, its number is
   `expoProject` in `brand.json`. (For a copy of your own: `npx eas-cli@latest init`.)
2. *Done for this project.* The Android app is registered in Firebase, and its
   `google-services.json` lies in this folder. Git ignores it. `.env` names it with
   `GOOGLE_SERVICES_JSON=./google-services.json`.
3. **The key that lets Expo knock through Google.** It opens the whole Firebase project,
   so only you should ever hold it. Do not send it to anybody, not in a chat either.
   - https://console.firebase.google.com, your project, the wheel, **Project settings**,
     **Service accounts**, **Generate new private key**, **Generate key**. A file is downloaded.
   - In this folder: `npx eas-cli@latest credentials -p android`. Not on the website: its page
     for a new app insists on a keystore, which is not needed for this. Choose with the arrow
     keys and Enter: **production**, **Google Service Account**, **Manage your Google Service
     Account Key for Push Notifications (FCM V1)**, **Set up a Google Service Account Key for
     Push Notifications (FCM V1)**. If it shows a list of keys: **Upload a new service account
     key**. Then paste the path of the file, without quotation marks. It is done when it says
     "Google Service Account Key assigned to com.mioamore.app for FCM V1".
   - Delete the file from your computer. **Never** put it into this folder.
   - If somebody else has seen it: make a new one, upload that, and delete the old one at
     https://console.cloud.google.com/iam-admin/serviceaccounts (your project, the account that
     begins with `firebase-adminsdk`, **Keys**).

   Nothing has to be built again for this: phones that have the app knock from then on.

## 4. iPhone

*Set aside for now (27 December 2026). Android comes first.*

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

## 5. Google Play

The recipe is in `eas.json`, and the settings the builder needs are stored in the Expo
project (`npx eas-cli@latest env:list production` shows them).

```
npx eas-cli@latest build --platform android --profile preview      an app file to hand around
npx eas-cli@latest build --platform android --profile production   the bundle for Google Play
npx eas-cli@latest submit --platform android                       hands it to Google Play
```

The first build asks whether Expo shall make and keep the **signing key**: say yes. From
then on it is always the same key, and that matters: Android only updates an app that is
signed with the same one. The file from `npm run build:android` is signed with a test
key. So whoever has that one has to remove it once before installing the one from Expo.
Nothing is lost by that: signing in brings everything back.

Before that:

- **The name.** "Mio Amore" is also a well-known bakery chain in Kolkata. For
  the two of you that does not matter. Before publishing, check whether the name
  is free to use for an app, or change it in `brand.json` (one place, everywhere
  at once).
- **A privacy page** on the web, which Google asks for. It is written:
  [PRIVACY.md](PRIVACY.md). Once this folder is on GitHub, its address is the one in
  `brand.json` under `privacy`, and the app links to it ("Who can see what").
  Read it once, because it speaks in your name.
- **Somebody who reads reports.** On the square people can report a post or a
  couple. Reports land in the `reports` collection in Firestore. Google
  expects them to be looked at within a day or so, and there is no page for that
  yet.
- Erasing an account from inside the app, which Google requires, is there:
  Your room, Your place, Erase my account.
