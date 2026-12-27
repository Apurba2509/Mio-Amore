/** What Home's own buttons open: how you are, today's answer, a date to look forward to. */
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useDerivedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';

import { MOODS, NEEDS } from '@/content/moods';
import type { Question } from '@/content/questions';
import { gifts, kv, store, useDoc, useList, useMe, useSession, useThem } from '@/data';
import type { Look } from '@/data/look';
import type { Day } from '@/data/types';
import { askThePhone, mayRemind } from '@/features/out/ring';
import { buzz, feel } from '@/feel';
import { addDays, ago, dateOf, dayOf, daysBetween, longDate, nextYearly, weekday } from '@/lib/dates';
import { Calendar } from '@/paper/Calendar';
import { Field, ForWhom, LetterPaper, Pick, Shake } from '@/paper/forms';
import { Fibre, Ink, Label, rest, Stitched, usePaper } from '@/paper/kit';
import { ask, sheet, slip } from '@/paper/Over';
import { Portrait } from '@/paper/portrait';
import { Roll } from '@/paper/Roll';

import { FACES, faceFor } from './casting';

/* ------------------------------------------------------------ how you are */

function Face({ id, label, look, on, size, onPress }: { id: string; label: string; look: Look; on: boolean; size: number; onPress: () => void }) {
  const t = usePaper();
  const p = useDerivedValue(() => withSpring(on ? 1 : 0, { mass: 0.7, damping: 10, stiffness: 190 }));
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: -5 * p.get() }, { scale: 1 + 0.2 * p.get() }, { rotate: `${-4 * p.get()}deg` }] }));
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      onPress={() => {
        buzz('light');
        onPress();
      }}
      style={s.face}>
      <Animated.View style={a}>
        <Portrait cast={{ ...look, ...FACES[id] }} size={size} />
      </Animated.View>
      <Ink kind="tiny" center numberOfLines={1} color={on ? (t.night ? '#F08A98' : t.cherry) : t.soft}>
        {label}
      </Ink>
    </Pressable>
  );
}

/** Four in a row, on any phone. */
export const moodFace = (width: number) => Math.min(74, Math.floor((Math.min(width, 560) - 44) / 4 - 14));

function MoodSheet() {
  const me = useMe();
  const them = useThem();
  const { uid } = useSession();
  const { width } = useWindowDimensions();
  const now = useList('mood').findLast((m) => m.by === uid && dayOf(m.at) === dayOf());
  const [mood, setMood] = useState(now?.d.m);
  const [need, setNeed] = useState(now?.d.need);
  const [note, setNote] = useState(now?.d.note ?? '');
  const size = moodFace(width);
  return (
    <Roll>
      <Ink kind="h1">How are you today?</Ink>
      <View style={s.faces} accessibilityRole="radiogroup">
        {MOODS.map((m) => <Face key={m.id} id={m.id} label={m.label} look={me.look} size={size} on={mood === m.id} onPress={() => setMood(m.id)} />)}
      </View>
      {mood ? (
        <Animated.View entering={FadeIn.duration(260)} style={s.more}>
          <Ink kind="h3">What would help?</Ink>
          <View style={s.picks}>
            {NEEDS.map((n) => <Pick key={n.id} label={n.label} on={need === n.id} onPress={() => setNeed(need === n.id ? undefined : n.id)} />)}
          </View>
          <Field value={note} onChangeText={setNote} placeholder="a few words, if you like" maxLength={90} accessibilityLabel="A few words" />
          <Label
            title={`Tell ${them.name}`}
            style={s.main}
            onPress={() => {
              store.put('mood', { m: mood, note: note.trim() || undefined, need });
              feel.send();
              sheet.close();
            }}
          />
        </Animated.View>
      ) : null}
    </Roll>
  );
}

/* --------------------------------------------------------- today's answer */

/** A folded letter that opens. */
function Letter({ from, look, text, when, wait }: { from: string; look: Look; text: string; when: number; wait: number }) {
  const t = usePaper();
  return (
    <Animated.View
      entering={() => {
        'worklet';
        return {
          initialValues: { opacity: 0, transform: [{ perspective: 900 }, { rotateX: '-86deg' }] },
          animations: { opacity: withDelay(wait, withTiming(1, { duration: 160 })), transform: [{ perspective: 900 }, { rotateX: withDelay(wait, withSpring('0deg', { mass: 1, damping: 13, stiffness: 90 })) }] },
        };
      }}
      style={[s.letter, { backgroundColor: t.cream.bg, transformOrigin: 'top' }, rest(t, 2)]}>
      <View style={s.under}>
        <Fibre card strength={0.8} />
      </View>
      <View style={s.from}>
        <Portrait cast={{ ...look, ...faceFor() }} size={44} />
        <Ink kind="h3" color={t.cream.ink}>
          {from}
        </Ink>
        <Ink kind="tiny" color="#94766B">
          {ago(when)}
        </Ink>
      </View>
      <Ink kind="hand" color={t.cream.ink}>
        {text}
      </Ink>
    </Animated.View>
  );
}

function AnswerSheet({ q }: { q: Question }) {
  const me = useMe();
  const them = useThem();
  const mine = useDoc('answer', `answer:${q.id}:${me.uid}`);
  const theirs = useDoc('answer', `answer:${q.id}:${them.uid}`);
  const [text, setText] = useState(mine?.d.a ?? '');
  const [writing, setWriting] = useState(!mine);
  const [empty, setEmpty] = useState(0);
  const both = !!mine && !!theirs && !writing;
  return (
    <Roll>
      <Ink kind="label" faint>
        Washed up today
      </Ink>
      <Ink kind="h1">{q.text}</Ink>
      {both ? (
        <View style={s.letters}>
          <Letter from={them.name} look={them.look} text={theirs.d.a} when={theirs.at} wait={120} />
          <Letter from={me.name} look={me.look} text={mine.d.a} when={mine.at} wait={300} />
          <Stitched title="Change mine" onPress={() => setWriting(true)} />
        </View>
      ) : writing ? (
        <View style={s.more}>
          <Shake n={empty}>
            <LetterPaper value={text} onChange={setText} placeholder="dear you," />
          </Shake>
          <Ink soft>{theirs ? `${them.name}’s is already in the bottle. Yours opens them both.` : `It stays closed until ${them.name} has answered too.`}</Ink>
          <Label
            title={theirs ? 'Open them' : 'Into the bottle'}
            style={s.main}
            onPress={() => {
              if (!text.trim()) {
                feel.oops();
                return setEmpty(empty + 1);
              }
              store.put('answer', { q: q.id, a: text.trim() }, { id: `answer:${q.id}:${me.uid}` });
              if (theirs) {
                feel.yay();
                setWriting(false);
              } else {
                feel.send();
                sheet.close();
                slip({ keep: 'bottle', title: 'In the bottle', body: `It opens when ${them.name} answers too.` });
              }
            }}
          />
        </View>
      ) : (
        <View style={s.more}>
          <Ink kind="hand">{mine?.d.a}</Ink>
          <Ink soft>Waiting for {them.name}. Then both open.</Ink>
          <Stitched title="Change mine" onPress={() => setWriting(true)} />
        </View>
      )}
    </Roll>
  );
}

/* --------------------------------------------------------- a date to come */

type Opening = 'me' | 'eve' | 'day';
/** When a secret date shows itself: at eight the evening before, or at seven that morning. */
const openingTime = (day: Day, how: 'eve' | 'day') => {
  const d = dateOf(how === 'eve' ? addDays(day, -1) : day);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), how === 'eve' ? 20 : 7).getTime();
};

/** Asked once, right after the first date, when it is clear what for. */
async function offerReminders() {
  if (Platform.OS === 'web' || kv.get('reminders-asked') || (await mayRemind())) return;
  await new Promise((r) => setTimeout(r, 900));
  const yes = await ask({ keep: 'proud', title: 'Shall I remind you?', body: 'A week before, the day before, and that morning. Never more than one a day, never at night.', yes: 'Yes please', no: 'Not now' });
  kv.set('reminders-asked', '1');
  if (yes) await askThePhone();
}

function DateSheet({ id }: { id?: string }) {
  const them = useThem();
  const old = useDoc('event', id);
  const today = dayOf();
  const [title, setTitle] = useState(old?.d.title ?? '');
  const [day, setDay] = useState<Day | undefined>(old?.d.day);
  const [yearly, setYearly] = useState(!!old?.d.yearly);
  const [justMe, setJustMe] = useState(!!old?.me);
  const gift = useDoc('gift', old && `gift:${old.id}`);
  const [how, setHow] = useState<Opening>(gift && old ? (gift.d.opens === openingTime(old.d.day, 'eve') ? 'eve' : 'day') : 'me');
  const [parcel, setParcel] = useState(!!gift?.d.wrapped);
  const [noTitle, setNoTitle] = useState(0);
  const [noDay, setNoDay] = useState(0);
  const left = day ? (yearly ? nextYearly(day, today).inDays : daysBetween(today, day)) : undefined;
  const wasMine = !!old?.me;
  return (
    <Roll
      foot={
        <>
          <Ink soft style={s.count}>
            {day && left !== undefined ? `${weekday(day)}, ${longDate(day)}. ${left === 0 ? 'That is today.' : left === 1 ? 'One more day.' : `${left} more days.`}` : 'Ring a day on the calendar.'}
          </Ink>
          <Label
            title={old ? (wasMine && !justMe ? `Show ${them.name}` : 'Save') : 'Add it'}
            style={s.main}
            onPress={() => {
              if (!title.trim() || !day) {
                feel.oops();
                return title.trim() ? setNoDay(noDay + 1) : setNoTitle(noTitle + 1);
              }
              const d = { title: title.trim(), day, yearly: yearly ? (1 as const) : undefined };
              // Changing a date leaves its author alone. A secret written again
              // without the private mark goes to both of you.
              let saved = old?.id;
              if (old && wasMine === justMe) store.edit<'event'>(old.id, d);
              else saved = store.put('event', { ...old?.d, ...d, icon: '', tone: '' }, { id: old?.id, at: old?.at, me: justMe }).id;
              const opens = justMe && !yearly && how !== 'me' ? openingTime(day, how) : 0;
              if (saved && opens > Date.now()) gifts.wrap(saved, opens, parcel);
              else if (gift && old) void gifts.unwrap(old.id);
              feel.paper();
              sheet.close();
              void offerReminders();
              if (justMe && !wasMine) slip({ keep: 'letter', title: 'Your secret', body: opens ? `It opens for ${them.name} by itself. Until then only you know.` : `Only you can see it. Open it again to show ${them.name}.` });
            }}
          />
        </>
      }>
      <Ink kind="h1">{old ? 'This date' : 'What are you counting down to?'}</Ink>
      <Shake n={noTitle}>
        <Field kind="h2" value={title} onChangeText={setTitle} placeholder="Gelato by the sea" maxLength={48} accessibilityLabel="What happens" returnKeyType="done" />
      </Shake>
      <Shake n={noDay}>
        <Calendar value={day} onChange={setDay} from={yearly ? undefined : today} />
      </Shake>
      <View style={s.line}>
        <Pick label="Only once" on={!yearly} onPress={() => setYearly(false)} />
        <Pick label="Every year" on={yearly} onPress={() => setYearly(true)} />
      </View>
      {!old || wasMine ? <ForWhom justMe={justMe} onChange={setJustMe} them={them.name} /> : null}
      {justMe && day && !yearly ? (
        <Animated.View entering={FadeIn.duration(240)} style={s.open}>
          <Ink kind="h3">When may {them.name} see it?</Ink>
          <View style={s.picks}>
            <Pick label="When I show it" on={how === 'me'} onPress={() => setHow('me')} />
            {openingTime(day, 'eve') > Date.now() ? <Pick label="The evening before" on={how === 'eve'} onPress={() => setHow('eve')} /> : null}
            {openingTime(day, 'day') > Date.now() ? <Pick label="That morning" on={how === 'day'} onPress={() => setHow('day')} /> : null}
          </View>
          {how !== 'me' ? (
            <View style={s.picks}>
              <Pick label="Say nothing" on={!parcel} onPress={() => setParcel(false)} />
              <Pick label="Leave a wrapped parcel" on={parcel} onPress={() => setParcel(true)} />
            </View>
          ) : null}
        </Animated.View>
      ) : null}
      {old ? (
        <Stitched
          title="Take it down"
          onPress={async () => {
            if (!(await ask({ title: `Take down “${old.d.title}”?`, yes: 'Take it down', no: 'Keep it' }))) return;
            if (gift) void gifts.unwrap(old.id);
            store.drop(old.id);
            feel.paper();
            sheet.close();
          }}
        />
      ) : null}
    </Roll>
  );
}

export const openMood = () => sheet.open(<MoodSheet />);
export const openAnswer = (q: Question) => sheet.open(<AnswerSheet q={q} />);
export const openDate = (id?: string) => {
  if (id?.startsWith('gift:')) return slip({ keep: 'letter', title: 'No peeking', body: 'It opens by itself, at its own time.' });
  if (id && !store.get<'event'>(id)) return slip({ keep: 'proud', title: 'This one counts itself', body: 'Anniversaries and birthdays show up on their own.' });
  sheet.open(<DateSheet id={id} />);
};

const s = StyleSheet.create({
  faces: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14 },
  face: { width: '25%', alignItems: 'center', gap: 2 },
  more: { gap: 16 },
  picks: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, rowGap: 8 },
  main: { alignSelf: 'center', marginTop: 6 },
  letters: { gap: 18, paddingTop: 4 },
  letter: { padding: 16, paddingBottom: 18, gap: 6, borderRadius: 2 },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  from: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  line: { flexDirection: 'row', gap: 26, justifyContent: 'center' },
  count: { textAlign: 'center' },
  open: { gap: 10 },
});
