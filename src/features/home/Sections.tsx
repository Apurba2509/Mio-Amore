/** What lies on the page under the bay. Each part is only worked out again when its own content changes. */
import { type ComponentRef, memo, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { MOODS, moodOf, needOf } from '@/content/moods';
import type { Question } from '@/content/questions';
import { type Touch, TOUCHES } from '@/content/touches';
import type { Someone } from '@/data';
import type { Photo, TouchKind } from '@/data/types';
import { usePicture } from '@/features/photos';
import { buzz } from '@/feel';
import { ago } from '@/lib/dates';
import type { KeepName } from '@/paper/keep';
import { type CardName, Ink, Keep, Label, Print, Stamp, Stitched, Ticket, usePaper } from '@/paper/kit';
import { lift } from '@/paper/Lift';
import { ARRIVALS, THRESHOLDS } from '@/scene/harbour';
import { SPRING } from '@/theme';

import { faceFor } from './casting';
import { Parcel } from './Parcel';

export const PAD = 22;

/* ------------------------------------------------- send a little something */

function Gift({ gift, onSend }: { gift: Touch; onSend: (k: TouchKind, keep: KeepName, x: number, y: number) => void }) {
  const p = useSharedValue(0);
  const wob = useSharedValue(0);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: -7 * p.get() }, { rotate: `${wob.get()}deg` }, { scale: 1 + 0.07 * p.get() }] }));
  const box = useRef<ComponentRef<typeof View>>(null);
  const again = useRef<ReturnType<typeof setInterval>>(undefined);
  const send = () => box.current?.measureInWindow((x, y, w, h) => onSend(gift.id, gift.keep, x + w / 2, y + h * 0.4));
  return (
    <Pressable
      ref={box}
      accessibilityRole="button"
      accessibilityLabel={`Send ${gift.says}`}
      accessibilityHint="Hold to keep sending"
      delayLongPress={320}
      onPressIn={() => {
        p.set(withSpring(1, SPRING.squish));
        buzz('light');
      }}
      onPressOut={() => {
        p.set(withSpring(0, SPRING.bouncy));
        wob.set(withSequence(withTiming(-7, { duration: 80 }), withRepeat(withSequence(withTiming(6, { duration: 90 }), withTiming(-4, { duration: 90 })), 2), withSpring(0, SPRING.bouncy)));
        clearInterval(again.current);
      }}
      onPress={send}
      onLongPress={() => {
        send();
        again.current = setInterval(send, 210);
      }}
      style={s.gift}>
      <Animated.View style={a}>
        <Keep name={gift.keep} size={104} />
      </Animated.View>
      <Ink kind="bold" center numberOfLines={1} style={s.giftWord}>
        {gift.says}
      </Ink>
    </Pressable>
  );
}

export const Gifts = memo(function Gifts({ them, onSend }: { them: Someone; onSend: Parameters<typeof Gift>[0]['onSend'] }) {
  return (
    <View>
      <Ink kind="h2" style={s.lead}>
        Send {them.name}
      </Ink>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tray}>
        {TOUCHES.map((g) => (
          <Gift key={g.id} gift={g} onSend={onSend} />
        ))}
      </ScrollView>
    </View>
  );
});

/* ------------------------------------------------------------ how you are */

export interface Feeling {
  m: string;
  note?: string;
  need?: string;
  at: number;
}

export const Feelings = memo(function Feelings({ me, them, mine, theirs, onTell, onOpenThem }: { me: Someone; them: Someone; mine?: Feeling; theirs?: Feeling; onTell: () => void; onOpenThem: () => void }) {
  const mt = moodOf(theirs?.m);
  const mm = moodOf(mine?.m);
  const need = needOf(theirs?.need)?.says;
  return (
    <View style={s.feel}>
      {them.here ? (
      <View style={s.feelRow}>
        <Stamp cast={{ ...them.look, ...faceFor(theirs?.m) }} mood={mt?.label ?? them.name} when={theirs ? ago(theirs.at).replace(' ago', '') : undefined} tone={mt?.tone ?? 'marina'} tilt={-4} width={122} onPress={onOpenThem} label={mt ? `${them.name} ${mt.is}` : `${them.name} has not said yet`} />
        <View style={s.feelWords}>
          <Ink kind="h2">{mt ? `${them.name} ${mt.is}` : `${them.name} has not said yet`}</Ink>
          {theirs?.note ? <Ink kind="hand">{theirs.note}</Ink> : null}
          {need ? <Ink soft>{need.replace(/^and /, '').replace(/^./, (c) => c.toUpperCase())}.</Ink> : null}
        </View>
      </View>
      ) : null}
      <View style={[s.feelRow, s.mine]}>
        <View style={[s.feelWords, s.right]}>
          <Ink kind="h3" style={s.rightText}>
            {mm ? `You said: ${mm.label.toLowerCase()}` : them.here ? 'And you?' : 'How are you today?'}
          </Ink>
          {mine?.note ? (
            <Ink kind="handSmall" style={s.rightText}>
              {mine.note}
            </Ink>
          ) : null}
          <Stitched title={mm ? 'Something changed' : them.here ? `Tell ${them.name} how you are` : 'Say it'} onPress={onTell} style={s.end} />
        </View>
        <Stamp cast={{ ...me.look, ...faceFor(mine?.m) }} mood={mm?.label ?? 'You'} when={mine ? ago(mine.at).replace(' ago', '') : undefined} tone={mm?.tone ?? 'butter'} tilt={5} width={88} onPress={onTell} label={mm ? `You are ${mm.label}` : 'Say how you are'} />
      </View>
    </View>
  );
});

/* ----------------------------------------------------- message in a bottle */

export const Bottle = memo(function Bottle({ q, them, iAnswered, theyAnswered, onOpen }: { q: Question; them: Someone; iAnswered: boolean; theyAnswered: boolean; onOpen: () => void }) {
  const line = iAnswered && theyAnswered ? 'You have both answered.' : iAnswered ? `Yours is in. Waiting for ${them.name}.` : theyAnswered ? `${them.name} has answered. Yours opens them both.` : 'You both answer, then it opens.';
  return (
    <View style={s.bottle}>
      <Keep name="bottle" size={230} style={s.bottlePic} />
      <View style={s.bottleWords}>
        <Ink kind="label" faint>
          Washed up today
        </Ink>
        <Ink kind="h1" style={s.question}>
          {q.text}
        </Ink>
        <Ink soft style={s.bottleLine}>
          {line}
        </Ink>
        <Label title={iAnswered && theyAnswered ? 'Read them' : iAnswered ? 'Change mine' : 'Answer'} onPress={onOpen} />
      </View>
    </View>
  );
});

/* ---------------------------------------------------------------- tickets */

export interface Coming {
  id: string;
  big: string;
  unit: string;
  title: string;
  sub: string;
  /** Kept to myself for now. */
  secret?: boolean;
  /** A wrapped surprise from the other person. */
  parcel?: string;
}
const TONES: CardName[] = ['butter', 'marina', 'blush', 'sage'];

export const ComingUp = memo(function ComingUp({ list, onOpen, onAdd }: { list: Coming[]; onOpen: (id: string) => void; onAdd: () => void }) {
  return (
    <View>
      <View style={s.head}>
        <Ink kind="h2">Coming up</Ink>
        <Stitched title="Add a date" onPress={onAdd} />
      </View>
      {list.length ? null : <Ink soft style={s.lead}>What are you looking forward to? Write it down, and the days are counted for you.</Ink>}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tickets}>
        {list.map((c, i) => (c.parcel ? <Parcel key={c.id} from={c.parcel} big={c.big} unit={c.unit} onPress={() => onOpen(c.id)} /> : <Ticket key={c.id} big={c.big} unit={c.unit} title={c.title} sub={c.secret ? `only you know · ${c.sub}` : c.sub} tone={TONES[i % 4]} onPress={() => onOpen(c.id)} />))}
      </ScrollView>
    </View>
  );
});

/* ----------------------------------------------------------------- photos */

export interface OnPage {
  id: string;
  photo: Photo;
  caption?: string;
  loved?: boolean;
}

/** A print from your album. Tapped, that same print comes off the page. */
function Taped({ p, size, tilt, onLove }: { p: OnPage; size: number; tilt: number; onLove: (id: string, on: boolean) => void }) {
  const t = usePaper();
  const [away, setAway] = useState(false);
  const source = usePicture(p.photo.blob) ?? (p.photo.tiny ? { uri: p.photo.tiny } : undefined);
  // Its place is kept while it is still on its way.
  if (!source) return <View style={{ width: size, height: size * 1.2, backgroundColor: t.photo, opacity: 0.5, transform: [{ rotate: `${tilt}deg` }] }} />;
  return (
    <Print
      source={source}
      caption={p.caption}
      loved={p.loved}
      width={size}
      tilt={tilt}
      away={away}
      onPress={(from) => {
        setAway(true);
        lift({ source, caption: p.caption, from, tilt, loved: p.loved, onLove: (on) => onLove(p.id, on), onBack: () => setAway(false) });
      }}
    />
  );
}

export const OnThePage = memo(function OnThePage({ width, prints, title, onLove }: { width: number; prints: OnPage[]; title: string; onLove: (id: string, on: boolean) => void }) {
  const [a, b] = prints;
  if (!a) return null;
  const w = b ? width * 0.5 : width * 0.62;
  return (
    <View>
      <Ink kind="h2" style={s.lead}>
        {title}
      </Ink>
      <View style={[s.prints, { height: w * 1.38 }]}>
        <View style={{ position: 'absolute', left: PAD, top: 16 }}>
          <Taped key={a.id} p={a} size={w} tilt={-4} onLove={onLove} />
        </View>
        {b ? (
          <View style={{ position: 'absolute', right: PAD - 4, top: 42 }}>
            <Taped key={b.id} p={b} size={w * 0.86} tilt={5} onLove={onLove} />
          </View>
        ) : null}
      </View>
    </View>
  );
});

/* ---------------------------------------------------------------- the bay */

/** Pebbles in a row, one for each moment until something new arrives. */
export const NextArrival = memo(function NextArrival({ moments, level }: { moments: number; level: number }) {
  const t = usePaper();
  const next = ARRIVALS[level];
  const from = level ? THRESHOLDS[level - 1] : 0;
  const need = (THRESHOLDS[level] ?? 0) - from;
  const have = moments - from;
  const stones = useMemo(() => Array.from({ length: Math.min(need, 12) }, (_, i) => ({ w: 17 + ((i * 7) % 5) * 1.6, h: 12 + ((i * 11) % 4) * 1.4, r: ((i * 37) % 40) - 20 })), [need]);
  if (!next) return null;
  const left = need - have;
  return (
    <View style={s.next}>
      <Ink kind="h3">
        {left === 1 ? 'One more moment' : `${left} more moments`} and {next.name.replace(/^The /, 'the ')} arrives
      </Ink>
      <View style={s.stones}>
        {stones.map((p, i) => {
          const on = i < (have / need) * stones.length;
          return <View key={i} style={{ width: p.w, height: p.h, borderRadius: 9, transform: [{ rotate: `${p.r}deg` }], backgroundColor: on ? [t.blush.bg, t.butter.bg, t.marina.bg, t.sage.bg][i % 4] : 'transparent', borderWidth: on ? 0 : 1.4, borderColor: t.line, boxShadow: on ? `0px 2px 3px rgba(${t.shade},0.28), inset 0px 1.5px 2px rgba(255,255,255,0.45)` : undefined }} />;
        })}
      </View>
      <Ink soft>Every kiss, letter, photo and answer adds a stone. It only ever grows.</Ink>
    </View>
  );
});

export { MOODS };

const s = StyleSheet.create({
  lead: { marginHorizontal: PAD, marginBottom: 4 },
  tray: { paddingHorizontal: PAD - 14, gap: 0 },
  gift: { width: 108, alignItems: 'center' },
  giftWord: { marginTop: -8 },
  feel: { paddingHorizontal: PAD, gap: 14 },
  feelRow: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  feelWords: { flex: 1, gap: 5 },
  mine: { justifyContent: 'flex-end', paddingRight: 8 },
  right: { alignItems: 'flex-end' },
  rightText: { textAlign: 'right' },
  end: { alignSelf: 'flex-end' },
  bottle: { paddingHorizontal: PAD, minHeight: 210, justifyContent: 'center' },
  bottlePic: { position: 'absolute', right: -62, top: -46 },
  bottleWords: { gap: 8, paddingRight: 112 },
  question: { marginTop: 2 },
  bottleLine: { marginBottom: 6 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginHorizontal: PAD, marginBottom: 12 },
  tickets: { paddingHorizontal: PAD, paddingBottom: 14, gap: 14 },
  prints: {},
  next: { marginHorizontal: PAD, gap: 12 },
  stones: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
});
