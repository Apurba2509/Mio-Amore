/** Putting something into the album, and taking it out to look at. */
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { blobs, gifts, store, useDoc, useList, useMe, useThem } from '@/data';
import type { Day, Photo } from '@/data/types';
import { choosePhotos, keepPicture } from '@/features/photos';
import { type Kept, Secret, SHARED } from '@/features/Secret';
import { feel } from '@/feel';
import { dayOf, longDate, weekday } from '@/lib/dates';
import { burst } from '@/paper/Burst';
import { Calendar } from '@/paper/Calendar';
import { Field, LetterPaper, Pick } from '@/paper/forms';
import { Ink, Label, Print, Stitched, usePaper } from '@/paper/kit';
import { ask, sheet, slip } from '@/paper/Over';
import { Face } from '@/paper/Face';
import { Roll } from '@/paper/Roll';

import { Shot } from './Spread';

interface Picked {
  uri: string;
  width: number;
  height: number;
}

function AddSheet({ picked, id }: { picked: Picked[]; id?: string }) {
  const them = useThem();
  const { width } = useWindowDimensions();
  const old = store.get<'memory'>(id ?? '');
  const [more, setMore] = useState(picked);
  const [title, setTitle] = useState(old?.d.title ?? '');
  const [note, setNote] = useState(old?.d.note ?? '');
  const [day, setDay] = useState<Day>(old?.d.day ?? dayOf());
  const [other, setOther] = useState(false);
  const [place, setPlace] = useState(old?.d.place?.name ?? '');
  const [kept, setKept] = useState<Kept>(old?.me ? { justMe: true, opens: store.get<'gift'>(`gift:${old.id}`)?.d.opens ?? 0, parcel: !!store.get<'gift'>(`gift:${old.id}`)?.d.wrapped } : SHARED);
  // The photos are made ready while you are still writing, so nobody ever waits for them.
  // They leave the phone only when you say so: whoever picks the wrong one just closes this.
  const ready = useRef(new Map<string, Promise<Photo | undefined>>());
  useEffect(() => {
    for (const p of more) if (!ready.current.has(p.uri)) ready.current.set(p.uri, keepPicture(p.uri, p.width, p.height, { ours: false }).catch(() => undefined));
  }, [more]);

  const save = async () => {
    if (!more.length && !old?.d.photos.length && !title.trim() && !note.trim()) return feel.oops();
    feel.paper();
    sheet.close();
    const fresh = (await Promise.all(more.map((p) => ready.current.get(p.uri)))).filter((p): p is Photo => !!p);
    blobs.resend(fresh.map((p) => p.blob));
    const where = place.trim() ? { ...old?.d.place, name: place.trim() } : undefined;
    const d = { ...old?.d, title: title.trim() || undefined, note: note.trim() || undefined, day, photos: [...(old?.d.photos ?? []), ...fresh], place: where, tape: old?.d.tape ?? Math.floor(Math.random() * 5) };
    const saved = store.put('memory', d, { id: old?.id, at: old?.at, me: kept.justMe });
    if (kept.justMe && kept.opens > Date.now()) gifts.wrap(saved.id, kept.opens, kept.parcel);
    else if (old) void gifts.unwrap(saved.id);
    if (!old && !kept.justMe) burst({ kind: 'sparkles', n: 18 });
    if (kept.justMe && !old) slip({ keep: 'camera', title: 'Your secret', body: kept.opens ? `It opens for ${them.name} by itself.` : `Open it again when you want to show ${them.name}.` });
    if (fresh.length < more.length) slip({ keep: 'camera', title: 'Not every photo would open', body: 'The others are in the album.' });
  };

  const w = Math.min(132, (Math.min(width, 560) - 60) / 2.6);
  const today = dayOf();
  return (
    <Roll foot={<Label title={old ? (old.me && !kept.justMe ? `Show ${them.name}` : 'Save') : 'Into the album'} onPress={() => void save()} style={s.main} />}>
      <Ink kind="h1">{old ? 'This memory' : more.length ? 'Tape it down' : 'A memory without a picture'}</Ink>
      {more.length || old?.d.photos.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.scroll} contentContainerStyle={s.strip}>
          {old?.d.photos.map((p, i) => <Shot key={p.blob} photo={p} width={w} tilt={(i % 3) * 2 - 2} />)}
          {more.map((p, i) => <Print key={p.uri} source={{ uri: p.uri }} width={w} ratio={Math.max(0.74, Math.min(1.45, p.width / p.height))} tilt={(i % 3) * 2.4 - 2.4} />)}
        </ScrollView>
      ) : null}
      <Stitched title={more.length || old?.d.photos.length ? 'More photos' : 'Add photos'} onPress={async () => { const p = await choosePhotos(10); setMore((all) => [...all, ...p].slice(0, 20)); }} />
      <Field kind="h2" value={title} onChangeText={setTitle} placeholder="what is it called" maxLength={60} accessibilityLabel="Title" />
      <LetterPaper value={note} onChange={setNote} placeholder="and what do you want to remember about it?" max={1200} />
      <View style={s.picks}>
        <Pick label="Today" on={day === today && !other} onPress={() => { setOther(false); setDay(today); }} />
        <Pick label={day === today || !other ? 'Another day' : `${weekday(day)}, ${longDate(day)}`} on={other || day !== today} onPress={() => setOther(true)} />
      </View>
      {other || day !== today ? <Calendar value={day} onChange={(d) => { setOther(true); setDay(d); }} until={today} /> : null}
      <Field value={place} onChangeText={setPlace} placeholder="where was it?" maxLength={60} accessibilityLabel="Place" />
      {!old || old.me ? <Secret value={kept} onChange={setKept} them={them.name} /> : null}
    </Roll>
  );
}

/** Photos first, words after: the way everybody does it. */
export async function addMemory() {
  const picked = await choosePhotos(10).catch(() => []);
  sheet.open(<AddSheet picked={picked} />);
}

/* ------------------------------------------------------------- looking at one */

function ViewSheet({ id }: { id: string }) {
  const t = usePaper();
  const { width } = useWindowDimensions();
  const me = useMe();
  const them = useThem();
  const m = useDoc('memory', id);
  const loves = useList('react').filter((r) => r.d.on === id && r.d.e);
  const [page, setPage] = useState(0);
  const w = Math.min(width, 560) - 44;
  const gift = useDoc('gift', `gift:${id}`);
  const wide = useMemo(() => (m ? Math.max(...m.d.photos.map((p) => Math.min(1.36, p.h / p.w)), 0.7) : 1), [m]);
  if (!m) return null;
  const { photos, title, note, day, place } = m.d;
  const by = m.by === me.uid ? me : them;
  const mine = loves.some((l) => l.by === me.uid);
  const love = () => {
    if (mine) store.drop(`react:${id}:${me.uid}`);
    else {
      store.put('react', { on: id, e: 'heart' }, { id: `react:${id}:${me.uid}` });
      feel.kiss();
      burst({ kind: 'hearts', n: 10 });
    }
  };
  const keep = async () => {
    const p = photos[page];
    const uri = p && (await blobs.uri(p.blob));
    if (!uri) return slip({ keep: 'camera', title: 'Not here yet', body: 'The photo is still on its way.' });
    if (!(await requestPermissionsAsync(true)).granted) return slip({ keep: 'camera', title: 'Your photos are locked', body: 'You can allow it in the phone’s settings.' });
    await Asset.create(uri).then(() => slip({ keep: 'camera', title: 'Saved to your photos' }), () => slip({ keep: 'camera', title: 'That did not work', body: 'Try once more.' }));
  };
  return (
    <Roll>
      {photos.length ? (
        <View>
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} contentContainerStyle={s.pages} style={[s.scroll, { height: Math.min(w * wide, w * 1.36) + 54 }]} onScroll={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / (w + 44)))} scrollEventThrottle={32}>
            {photos.map((p, i) => (
              <View key={p.blob} style={{ width: w + 44, alignItems: 'center', justifyContent: 'center' }}>
                <Shot photo={p} width={p.h > p.w * 1.2 ? w * 0.86 : w} tilt={i % 2 ? 0.8 : -0.8} tape={false} />
              </View>
            ))}
          </ScrollView>
          {photos.length > 1 ? (
            <View style={s.dots}>
              {photos.map((p, i) => <View key={p.blob} style={{ width: i === page ? 16 : 7, height: 2.4, borderRadius: 1, backgroundColor: i === page ? t.thread : t.line }} />)}
            </View>
          ) : null}
        </View>
      ) : null}
      <View style={s.top}>
        <Face who={by} size={46} tilt={-3} eyes="happy" />
        <View style={s.fill}>
          {title ? <Ink kind="h1">{title}</Ink> : null}
          <Ink soft>
            {weekday(day)}, {longDate(day)}
            {place?.name ? `. ${place.name}` : ''}
          </Ink>
        </View>
      </View>
      {note ? <Ink kind="hand">{note}</Ink> : null}
      {m.me ? <Ink color={t.night ? '#F08A98' : t.cherry}>{gift ? `Only you see this. It opens for ${them.name} on ${longDate(dayOf(gift.d.opens))}.` : `Only you see this.`}</Ink> : null}
      <View style={s.acts}>
        <Stitched title={mine ? 'You love it' : 'Love it'} onPress={love} />
        {photos.length && Platform.OS !== 'web' ? <Stitched title="Save to my phone" color={t.soft} onPress={() => void keep()} /> : null}
        {m.by === me.uid ? <Stitched title={m.me ? 'Change or show it' : 'Change it'} color={t.soft} onPress={() => sheet.open(<AddSheet picked={[]} id={id} />)} /> : null}
        {m.by === me.uid ? (
          <Stitched
            title="Take it out"
            color={t.faint}
            onPress={async () => {
              if (!(await ask({ title: 'Take it out of the album?', body: m.me ? undefined : 'It disappears for both of you.', yes: 'Take it out', no: 'Leave it' }))) return;
              void gifts.unwrap(id);
              store.drop(id);
              photos.forEach((p) => void blobs.drop(p.blob));
              feel.paper();
              sheet.close();
            }}
          />
        ) : null}
      </View>
    </Roll>
  );
}
export const openMemory = (id: string) => sheet.open(<ViewSheet id={id} />);

const s = StyleSheet.create({
  scroll: { flexShrink: 1, marginHorizontal: -22 },
  strip: { paddingHorizontal: 26, paddingTop: 18, paddingBottom: 14, gap: 16, alignItems: 'center' },
  picks: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 24, rowGap: 8 },
  main: { alignSelf: 'center', marginTop: 4 },
  // The tallest photo sets the height; the others lie in the middle of it.
  pages: { alignItems: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 7, marginTop: 2 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  fill: { flex: 1 },
  acts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 26, rowGap: 14, paddingTop: 4 },
});
