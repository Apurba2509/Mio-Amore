/** The pages of your room: what you wear, what may ring, how private it is, and your place itself. */
import * as Clipboard from 'expo-clipboard';
import Constants from 'expo-constants';
import * as LocalAuthentication from 'expo-local-authentication';
import { router } from 'expo-router';
import { type ReactNode, useEffect, useState } from 'react';
import { Linking, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';

import { BRAND } from '@/config/brand';
import { session, setHome, setMe, store, useHome, useMe, useSession, useThem, useToday } from '@/data';
import { type Prefs, prefs, usePrefs } from '@/data/prefs';
import type { Day } from '@/data/types';
import { askThePhone, mayRemind } from '@/features/out/ring';
import { Making, openKeep, PLAIN } from '@/features/start/Login';
import { sayTrouble } from '@/features/start/trouble';
import { WoolBasket } from '@/features/start/Wool';
import { feel } from '@/feel';
import { age, dayOf, daysBetween, longDate } from '@/lib/dates';
import { Arrow, Calendar } from '@/paper/Calendar';
import { Field, Pick, Shake } from '@/paper/forms';
import { Ink, Label, Stitched, usePaper } from '@/paper/kit';
import { ask, sheet, slip } from '@/paper/Over';
import { Portrait } from '@/paper/portrait';
import { Roll } from '@/paper/Roll';
import { Sewn } from '@/paper/Sewn';

import { openPicture } from './Picture';

const flip = (k: { [K in keyof Prefs]: Prefs[K] extends boolean ? K : never }[keyof Prefs]) => (v: boolean) => prefs.set({ [k]: v });
export const hourText = (h: number) => (h === 0 ? 'midnight' : h === 12 ? 'noon' : `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`);

/* --------------------------------------------------------------- the passport */

function LookSheet() {
  const me = useMe();
  const [look, setLook] = useState(me.look);
  return (
    <Roll>
      <Ink kind="h1">What are you wearing?</Ink>
      <View style={s.middle}>
        <Portrait cast={{ ...look, eyes: 'happy', mouth: 'w', blush: 1 }} size={196} />
      </View>
      <WoolBasket look={look} onChange={setLook} />
      <Label
        title="Wear it"
        style={s.main}
        onPress={() => {
          setMe({ look });
          feel.yay();
          sheet.close();
        }}
      />
    </Roll>
  );
}

function NameSheet() {
  const me = useMe();
  const them = useThem();
  const theirs = store.get<'person'>(`person:${them.uid}`)?.d.name;
  const [name, setName] = useState(me.name);
  const [nick, setNick] = useState(them.here && them.name !== theirs ? them.name : '');
  const [n, setN] = useState(0);
  return (
    <Roll>
      <Ink kind="h1">Names</Ink>
      <Ink soft>This is how you are called here.</Ink>
      <Shake n={n}>
        <Field value={name} onChangeText={setName} placeholder="your name" maxLength={24} accessibilityLabel="Your name" />
      </Shake>
      {them.here ? (
        <>
          <Ink soft>And what do you call {theirs || 'them'}? Only you see this.</Ink>
          <Field value={nick} onChangeText={setNick} placeholder={theirs || 'a name only you use'} maxLength={24} accessibilityLabel="Your name for them" />
        </>
      ) : null}
      <Label
        title="Write it in"
        style={s.main}
        onPress={() => {
          if (!name.trim()) {
            feel.oops();
            return setN(n + 1);
          }
          if (name.trim() !== me.name) setMe({ name: name.trim() });
          const now = nick.trim();
          if (them.here && me.uid && now !== (them.name !== theirs ? them.name : '')) store.put('nick', { name: now }, { id: `nick:${me.uid}`, me: true });
          feel.paper();
          sheet.close();
        }}
      />
    </Roll>
  );
}

function DaySheet({ title, body, value, onSave, say }: { title: string; body: string; value?: Day; onSave: (d: Day) => void; say: (d: Day) => string }) {
  const today = useToday();
  const [day, setDay] = useState(value);
  const [n, setN] = useState(0);
  return (
    <Roll
      foot={
        <>
          <Ink soft center>
            {day ? say(day) : 'Tap the month to go back a long way at once.'}
          </Ink>
          <Label
            title="Write it in"
            style={s.main}
            onPress={() => {
              if (!day) {
                feel.oops();
                return setN(n + 1);
              }
              onSave(day);
              feel.paper();
              sheet.close();
            }}
          />
        </>
      }>
      <Ink kind="h1">{title}</Ink>
      <Ink soft>{body}</Ink>
      <Shake n={n}>
        <Calendar value={day} onChange={setDay} until={today} />
      </Shake>
    </Roll>
  );
}

function SinceSheet() {
  const since = useHome()?.since;
  const them = useThem();
  return <DaySheet title="Since when?" body={`The first day of you two. ${them.name} sees it change too.`} value={since} say={(d) => `${longDate(d)}. That makes ${daysBetween(d, dayOf()).toLocaleString('en')} days.`} onSave={(d) => setHome({ since: d })} />;
}

function BornSheet() {
  const me = useMe();
  const them = useThem();
  return <DaySheet title="When were you born?" body={them.here ? `So ${them.name} never forgets it.` : 'So your person never forgets it.'} value={me.birthday as Day | undefined} say={(d) => `${longDate(d)}. ${age(d)} times around the sun.`} onSave={(d) => setMe({ birthday: d })} />;
}

export const openLook = () => openPicture(() => sheet.open(<LookSheet />));
export const openNames = () => sheet.open(<NameSheet />);
export const openSince = () => sheet.open(<SinceSheet />);
export const openBorn = () => sheet.open(<BornSheet />);

/* ------------------------------------------------------------ what may ring */

function Hour({ label, value, onChange }: { label: string; value: number; onChange: (h: number) => void }) {
  const step = (d: -1 | 1) => () => {
    feel.tick();
    onChange((value + d + 24) % 24);
  };
  return (
    <View style={s.hour}>
      <Ink kind="bold" style={s.fill}>
        {label}
      </Ink>
      <Arrow to={-1} label="An hour earlier" onPress={step(-1)} />
      <Ink kind="h2" center style={s.clock}>
        {hourText(value)}
      </Ink>
      <Arrow to={1} label="An hour later" onPress={step(1)} />
    </View>
  );
}

function RingSheet() {
  const p = usePrefs();
  const them = useThem();
  const [may, setMay] = useState(true);
  useEffect(() => {
    void mayRemind().then(setMay);
  }, []);
  return (
    <Roll>
      <Ink kind="h1">Notifications</Ink>
      {!may && Platform.OS !== 'web' ? (
        <View style={s.note}>
          <Ink soft>Your phone does not allow notifications from this app yet.</Ink>
          <Stitched
            title="Allow it"
            onPress={() => void askThePhone().then((ok) => (ok ? setMay(true) : Linking.openSettings()))}
          />
        </View>
      ) : null}
      <Sewn label="Messages" on={p.notifyChat} onChange={flip('notifyChat')} />
      <Sewn label="Kisses, hugs and thoughts" on={p.notifyTouches} onChange={flip('notifyTouches')} />
      <Sewn label="Things you share" note="Letters, moods, answers, games, memories" on={p.notifyTogether} onChange={flip('notifyTogether')} />
      <Sewn label="Your dates" note="In the morning, when one comes closer" on={p.notifyDates} onChange={flip('notifyDates')} />
      <Sewn label="The square" note="Somebody loved or said something" on={p.notifyPiazza} onChange={flip('notifyPiazza')} />
      <Sewn label="The question of the day" on={p.questionHour >= 0} onChange={(on) => prefs.set({ questionHour: on ? 20 : -1 })} />
      {p.questionHour >= 0 ? <Hour label="At" value={p.questionHour} onChange={(questionHour) => prefs.set({ questionHour })} /> : null}
      <Sewn label="Say who and what" note={p.previews ? 'On the lock screen, for anybody to read' : `The lock screen only says “Something from ${them.name}”`} on={p.previews} onChange={flip('previews')} />
    </Roll>
  );
}

function QuietSheet() {
  const p = usePrefs();
  return (
    <Roll>
      <Ink kind="h1">Quiet at night</Ink>
      <Ink soft>Messages still arrive. They only do it on tiptoe.</Ink>
      <Sewn label="Keep it quiet" on={p.quiet} onChange={flip('quiet')} />
      {p.quiet ? (
        <>
          <Hour label="From" value={p.quietFrom} onChange={(quietFrom) => prefs.set({ quietFrom })} />
          <Hour label="Until" value={p.quietTo} onChange={(quietTo) => prefs.set({ quietTo })} />
        </>
      ) : null}
    </Roll>
  );
}

function PhoneSheet() {
  const p = usePrefs();
  const sky = (label: string, v: Prefs['sky']) => <Pick key={v} label={label} on={p.sky === v} onPress={() => prefs.set({ sky: v })} />;
  return (
    <Roll>
      <Ink kind="h1">Light, sound and touch</Ink>
      <Ink kind="h3">The sky over your bay</Ink>
      <View style={s.picks}>{[sky('Follows the real one', 'auto'), sky('Always day', 'day'), sky('Always evening', 'night')]}</View>
      <Sewn label="Sounds" on={p.sounds} onChange={flip('sounds')} />
      <Sewn label="Little taps in your hand" on={p.haptics} onChange={flip('haptics')} />
      <Sewn label="Calm water" note="Fewer things that drift and fly about" on={p.calm} onChange={flip('calm')} />
    </Roll>
  );
}

export const openRing = () => sheet.open(<RingSheet />);
export const openQuiet = () => sheet.open(<QuietSheet />);
export const openPhone = () => sheet.open(<PhoneSheet />);

/* ----------------------------------------------------------------- the lock */

function LockSheet() {
  const p = usePrefs();
  const turn = async (on: boolean) => {
    if (Platform.OS === 'web') return;
    if (on && (await LocalAuthentication.getEnrolledLevelAsync()) === LocalAuthentication.SecurityLevel.NONE) {
      return slip({ keep: 'letter', title: 'Your phone has no lock itself', body: 'Set a fingerprint, a face or a code in its settings first.', ms: 5200 });
    }
    // Whoever turns it off has to be able to open it.
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: on ? 'Lock this up' : 'Leave it open' });
    if (r.success) prefs.set({ lock: on });
  };
  return (
    <Roll>
      <Ink kind="h1">A lock on the book</Ink>
      <Ink soft>Opens with your finger, your face or the code of your phone. While it is on, the app also hides itself when you switch between apps, and nobody can take a picture of the screen.</Ink>
      <Sewn label="Lock it" on={p.lock} onChange={(on) => void turn(on)} />
    </Roll>
  );
}
export const openLock = () => sheet.open(<LockSheet />);

/* --------------------------------------------------------------- your place */

/** Asks for the password only. Used wherever something needs to be certain that it is you. */
function PasswordSheet({ title, body, yes, onGo }: { title: string; body: string; yes: string; onGo: (password: string, part: (p: number) => void) => Promise<void> }) {
  const { width } = useWindowDimensions();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [part, setPart] = useState(0);
  const [n, setN] = useState(0);
  const go = async (word = password) => {
    if (busy) return;
    if (!word) {
      feel.oops();
      return setN(n + 1);
    }
    setBusy(true);
    try {
      await onGo(word, setPart);
      sheet.close();
    } catch (e) {
      sayTrouble(e);
      setBusy(false);
      setPart(0);
    }
  };
  return (
    <Roll>
      <Ink kind="h1">{title}</Ink>
      <Ink soft>{body}</Ink>
      <Shake n={n}>
        <Field kind="h2" value={password} onChangeText={setPassword} placeholder="password" secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="current-password" textContentType="password" editable={!busy} accessibilityLabel="Password" onEnter={(x) => void go(x)} />
      </Shake>
      <Making part={busy ? part : 0} width={Math.min(width, 560) - 44} />
      <Label title={busy ? 'One moment' : yes} onPress={() => void go()} style={s.main} />
    </Roll>
  );
}

/** The login has run out. Nothing is lost, but nothing travels either. */
export const openAgain = () =>
  sheet.open(
    <PasswordSheet
      title="Knock once more"
      body={`Your login has run out. Everything is still here, but nothing travels until you go in again${session.state.email ? ` as ${session.state.email}` : ''}.`}
      yes="Go in"
      onGo={async (password, part) => {
        await session.signIn(session.state.email ?? '', password, part);
        feel.yay();
      }}
    />,
  );

function NewPasswordSheet() {
  const [old, setOld] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [n, setN] = useState(0);
  const go = async () => {
    if (busy) return;
    if (!old || next.length < 8) {
      feel.oops();
      return setN(n + 1);
    }
    setBusy(true);
    try {
      await session.changePassword(old, next);
      feel.yay();
      sheet.close();
      slip({ keep: 'letter', title: 'The new one works now', body: 'On your other phones you go in again with it.' });
    } catch (e) {
      sayTrouble(e);
      setBusy(false);
    }
  };
  return (
    <Roll>
      <Ink kind="h1">A new password</Ink>
      <Shake n={n}>
        <View style={s.fields}>
          <Field kind="h2" value={old} onChangeText={setOld} placeholder="the one you have now" secureTextEntry autoCapitalize="none" autoComplete="current-password" textContentType="password" editable={!busy} accessibilityLabel="Password now" />
          <Field kind="h2" value={next} onChangeText={setNext} placeholder="the new one, at least 8 letters" keyboardType={PLAIN} autoCorrect={false} autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" editable={!busy} accessibilityLabel="New password" />
        </View>
      </Shake>
      <Label title={busy ? 'Making your key' : 'Change it'} onPress={() => void go()} style={s.main} />
    </Roll>
  );
}

function SpareKeySheet() {
  const t = usePaper();
  const [code] = useState(() => session.recoveryCode());
  return (
    <Roll>
      <Ink kind="h1">Your spare key</Ink>
      <Ink soft>Everything you two share is sealed with a key that only your phones have. We could not open it if we wanted to. If you ever lose your phone and forget your password, this is what opens it again.</Ink>
      <View style={[s.key, { backgroundColor: t.cream.bg }]}>
        <Ink kind="h3" center color={t.cream.ink} selectable style={s.keyText}>
          {code}
        </Ink>
      </View>
      <Ink soft>Write it on paper and put it somewhere only you know. Whoever has it can read everything.</Ink>
      <Label
        title="Copy it"
        style={s.main}
        onPress={() => {
          void Clipboard.setStringAsync(code);
          feel.pop();
          slip({ keep: 'letter', title: 'Copied', body: 'Paste it into a password manager, not into a chat.' });
        }}
      />
    </Roll>
  );
}

const line = (title: string, onPress: () => void, color?: string): ReactNode => <Stitched key={title} title={title} onPress={onPress} color={color} />;

function PlaceSheet() {
  const t = usePaper();
  const { local, couple, email } = useSession();
  const them = useThem();
  const signOut = async () => {
    sheet.close();
    const yes = await ask(local
      ? { title: 'Leave without a trace?', body: 'Your place is only on this phone. When you go, everything you wrote here is gone for good.', yes: 'Forget it all', no: 'Stay' }
      : { title: 'Going out?', body: 'This phone forgets everything. It all comes back when you go in again.', yes: 'Go out', no: 'Stay' });
    if (!yes) return;
    await session.signOut();
    router.dismissTo('/');
  };
  const erase = async () => {
    sheet.close();
    if (!(await ask({ title: 'Erase everything?', body: `Your account and all that is in it${couple ? `, also what you share with ${them.name}` : ''}, on this phone and on the server. This cannot be undone.`, yes: 'Go on', no: 'Keep it' }))) return;
    if (local) {
      await session.erase('').catch(sayTrouble);
      return router.dismissTo('/');
    }
    sheet.open(
      <PasswordSheet
        title="One last time"
        body="Your password, so we know that it is really you."
        yes="Erase it all"
        onGo={async (password) => {
          await session.erase(password);
          router.dismissTo('/');
        }}
      />,
    );
  };
  return (
    <Roll gap={20}>
      <Ink kind="h1">Your place</Ink>
      <Ink soft>{local ? 'Everything is only on this phone so far. If it falls into the sea, it is all gone.' : `You go in as ${email}.`}</Ink>
      {local ? (
        session.hasCloud ? <Label title="Keep my place safe" onPress={openKeep} style={s.main} /> : null
      ) : (
        <>
          {line('Show me my spare key', () => sheet.open(<SpareKeySheet />))}
          {line('A new password', () => sheet.open(<NewPasswordSheet />))}
        </>
      )}
      {line(local ? 'Leave and forget it all' : 'Go out on this phone', () => void signOut(), t.soft)}
      {local ? null : line('Erase my account', () => void erase(), t.soft)}
    </Roll>
  );
}
export const openPlace = () => sheet.open(<PlaceSheet />);

/** End it, for both. Asked twice, because it cannot be undone. Without drama, and without begging. */
export async function breakUp(name: string, onGo: (on: boolean) => void) {
  if (!(await ask({ title: `Break up with ${name}?`, body: 'Everything you two share here is deleted, on both phones: messages, photos, letters, dates and games. Only what you kept for yourself stays. It cannot be brought back.', yes: 'Break up', no: 'No, stay' }))) return;
  if (!(await ask({ title: 'Are you sure?', body: 'If today is just a hard day, it can also wait until tomorrow.', yes: 'I am sure', no: 'Not today' }))) return;
  onGo(true);
  await session.leave().then(() => {
    // Out of the house for two, to the first page. The account stays, for whoever may come one day.
    router.dismissTo('/');
    slip({ keep: 'letter', title: 'It is over', body: 'Everything you two shared here is deleted. Your account is still yours. Take care of yourself.', ms: 7000 });
  }, sayTrouble);
  onGo(false);
}

/* --------------------------------------------------------------- small print */

function PrivateSheet() {
  const say = (title: string, body: string) => (
    <View key={title} style={s.para}>
      <Ink kind="h3">{title}</Ink>
      <Ink soft>{body}</Ink>
    </View>
  );
  return (
    <Roll>
      <Ink kind="h1">Who can see what</Ink>
      {[
        say('Only you two', 'Messages, photos, letters, dates, games, moods and where you are. They are sealed on your phone before they leave it. The server keeps envelopes it cannot open.'),
        say('Only you', 'What you mark as yours, and surprises until their day. Even the other phone does not get them early.'),
        say('The server', 'Your email, that the two of you belong together, and when something was sent. Not what.'),
        say('The square', 'Only what you put in your window yourselves, and only for the people you let in, unless you open it for everybody.'),
        say('Where you are', 'Only while you share it, only with your person, and it stops by itself.'),
        say('Nobody else', 'No ads, no trackers, nothing sold.'),
      ]}
      {line('The long version', () => void Linking.openURL(BRAND.privacy))}
    </Roll>
  );
}

function SmallSheet() {
  return (
    <Roll>
      <Ink kind="h1">Small print</Ink>
      <Ink soft>
        {BRAND.name}, version {Constants.expoConfig?.version ?? '1'}. The bay, the otters, the sounds and the papers were made for this app and for nothing else.
      </Ink>
      <Ink soft>Maps by OpenFreeMap, from the data of OpenStreetMap and everybody who walks around and adds a bench. The way between you is worked out on your phone.</Ink>
      <Ink soft>Letters by Alegreya Sans, Yeseva One, Molle and La Belle Aurore, all under the SIL Open Font License.</Ink>
      {line('OpenStreetMap', () => void Linking.openURL('https://www.openstreetmap.org/copyright'))}
      {line('OpenFreeMap', () => void Linking.openURL('https://openfreemap.org'))}
    </Roll>
  );
}
export const openPrivate = () => sheet.open(<PrivateSheet />);
export const openSmall = () => sheet.open(<SmallSheet />);

const s = StyleSheet.create({
  fill: { flex: 1 },
  middle: { alignItems: 'center' },
  main: { alignSelf: 'center', marginTop: 4 },
  picks: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 22, rowGap: 8 },
  hour: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 18 },
  clock: { width: 104 },
  note: { gap: 8 },
  fields: { gap: 14 },
  para: { gap: 2 },
  key: { padding: 18, borderRadius: 2, boxShadow: '0px 2px 6px rgba(40,20,20,0.3)' },
  keyText: { letterSpacing: 1.4, lineHeight: 30 },
});
