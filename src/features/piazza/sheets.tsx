/** Everything that opens on the Piazza: our own page, a new post, what people say, looking for a couple, and the news. */
import { router } from 'expo-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { blobs, identity, outbox, setMe, store, useHome, useMe, useSession, useThem } from '@/data';
import { type Activity, cleanHandle, type Comment, HANDLE, HandleTaken, type Media, type Post, type Profile } from '@/data/piazza';
import type { Raw } from '@/data/outbox';
import { newId } from '@/data/store';
import type { Photo } from '@/data/types';
import { SQUARE } from '@/features/out/cards';
import { choosePhotos, keepPicture } from '@/features/photos';
import { feel } from '@/feel';
import { ago, dayOf, longDate } from '@/lib/dates';
import { burst } from '@/paper/Burst';
import { Face } from '@/paper/Face';
import { Field, type Give, LetterPaper, Pick, Shake } from '@/paper/forms';
import { Ink, Label, Press, Print, Stitched, usePaper } from '@/paper/kit';
import { ask, sheet, slip } from '@/paper/Over';
import { Roll } from '@/paper/Roll';
import { Sewn } from '@/paper/Sewn';

import { chooseFilm, firstPicture, LONGEST_S, type PickedFilm } from './films';
import { begin, forgetReady, wontOpen } from './ready';
import { useApi, useAsked, useMyProfile, usePeople } from './state';
import { outside, Two } from './Two';

const failed = () => slip({ keep: 'fountain', title: 'The square is out of reach', body: 'No signal, most likely. Try again in a moment.' });

/* -------------------------------------------------------------- our own page */

function PageSheet() {
  const api = useApi();
  const { couple } = useSession();
  const me = useMe();
  const them = useThem();
  const since = useHome()?.since ?? dayOf(couple?.at ?? Date.now());
  const { profile, again, put } = useMyProfile();
  const pair = [me, them].sort((a, b) => ((a.uid ?? '') < (b.uid ?? '') ? -1 : 1));
  const [name, setName] = useState(profile?.name ?? pair.map((p) => p.name).join(' & '));
  const [handle, setHandle] = useState(profile?.handle ?? cleanHandle(pair.map((p) => p.name).join('.and.')));
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [open, setOpen] = useState(profile?.open ?? false);
  const [show, setShow] = useState(profile ? !!profile.since : false);
  const [n, setN] = useState(0);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!api || busy) return;
    if (!HANDLE.test(handle) || !name.trim()) {
      feel.oops();
      return setN(n + 1);
    }
    setBusy(true);
    try {
      const page = { handle, name: name.trim(), bio: bio.trim(), looks: identity().looks, open, since: show ? since : undefined };
      await api.saveProfile(page);
      if (couple) put({ ...page, couple: couple.id, lastPost: profile?.lastPost });
      feel.yay();
      sheet.close();
      if (!profile) burst({ kind: 'confetti' });
    } catch (e) {
      feel.oops();
      if (e instanceof HandleTaken) {
        setN(n + 1);
        slip({ keep: 'fountain', title: `@${handle} is taken`, body: 'Another couple was quicker. Try a different one.' });
      } else failed();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Roll foot={<Label title={busy ? 'One moment' : profile ? 'Save' : 'Open it'} onPress={() => void save()} style={s.main} />}>
      <Ink kind="h1">{profile ? 'Your window' : 'Open a window to the square'}</Ink>
      {!profile ? <Ink soft>Only what you put in it can be seen. Your chat, your album and where you are stay between the two of you.</Ink> : null}
      <View style={s.middle}>
        <Two profile={{ looks: identity().looks }} size={96} />
      </View>
      <Field kind="h2" value={name} onChangeText={setName} placeholder="your names" maxLength={60} accessibilityLabel="Your names" />
      <Shake n={n}>
        <Field value={handle ? `@${handle}` : ''} onChangeText={(v) => setHandle(cleanHandle(v))} placeholder="@a.short.name" autoCapitalize="none" autoCorrect={false} accessibilityLabel="Short name" />
      </Shake>
      <Field kind="h2" value={bio} onChangeText={setBio} placeholder="a line about you two" maxLength={160} multiline accessibilityLabel="About you two" style={s.bio} />
      <View style={s.picks}>
        <Pick label="We say who may look" on={!open} onPress={() => setOpen(false)} />
        <Pick label="Anybody may look" on={open} onPress={() => setOpen(true)} />
      </View>
      <View style={s.picks}>
        <Pick label="Keep our date to ourselves" on={!show} onPress={() => setShow(false)} />
        <Pick label={`Show “since ${longDate(since)}”`} on={show} onPress={() => setShow(true)} />
      </View>
      {me.face ? <Sewn label="Show my photo" note="Couples who come by see you. Otherwise they see your otter." on={!!me.face.out} onChange={(out) => setMe({ face: { ...me.face!, out } })} /> : null}
      {profile ? (
        <Stitched
          title="Close the window for good"
          style={s.main}
          onPress={async () => {
            if (!(await ask({ title: 'Take everything down?', body: 'Your page, your posts and what people wrote disappear from the square. Your album stays.', yes: 'Take it down', no: 'Keep it' }))) return;
            sheet.close();
            await api?.removeProfile().then(again, failed);
          }}
        />
      ) : null}
    </Roll>
  );
}
export const openPage = () => sheet.open(<PageSheet />);

/* ---------------------------------------------------------------- a new post */

type Where = 'square' | 'both' | 'album';

function PostSheet({ photos, film }: { photos: { uri: string; width: number; height: number }[]; film?: PickedFilm }) {
  const { uid = '' } = useSession();
  const them = useThem();
  const { width } = useWindowDimensions();
  const [text, setText] = useState('');
  const [where, setWhere] = useState<Where>('square');
  // They have a name from the beginning, and are made small while you write. When you press the
  // button this is usually done. If not, the post is in the feed all the same.
  const [raws] = useState((): Raw[] => (film ? [{ uri: film.uri, w: film.width, h: film.height, ms: film.ms }] : photos.map((p) => ({ uri: p.uri, w: p.width, h: p.height }))));
  const [ids] = useState(() => raws.map(() => `${newId()}_${film ? 'mp4' : 'jpg'}`));
  const [cover, setCover] = useState<string>();
  const covered = useRef<Promise<Photo | undefined>>(undefined);
  const posted = useRef(false);
  useEffect(() => {
    raws.forEach((r, i) => void begin(ids[i], r, !!film).catch(() => {}));
    if (film) covered.current ??= firstPicture(film).then((uri) => {
      setCover(uri);
      return uri ? keepPicture(uri, film.width, film.height, { ours: false }) : undefined;
    }).catch(() => undefined);
    return () => {
      if (!posted.current) forgetReady(ids);
    };
  }, [film, ids, raws]);

  const go = async () => {
    posted.current = true;
    feel.send();
    sheet.close();
    const said = { text: text.trim(), by: uid };
    const media = ids.map((id, i): Media => ({ id, w: raws[i].w, h: raws[i].h }));
    if (film) {
      const c = await covered.current;
      outbox.add({ t: 'video', media, cover: c && { id: c.blob, w: c.w, h: c.h, ...(c.tiny ? { tiny: c.tiny } : {}) }, ms: film.ms, ...said, raw: raws });
      return;
    }
    if (where !== 'album') outbox.add({ t: 'photo', media, ...said, raw: raws });
    if (where === 'square') return;
    const made = (await Promise.all(ids.map((id, i) => begin(id, raws[i], false).catch(() => undefined)))).filter((m): m is Media => !!m);
    if (!made.length) return where === 'album' ? wontOpen() : undefined;
    blobs.resend(made.map((m) => m.id));
    store.put('memory', { note: said.text || undefined, day: dayOf(), photos: made.map(({ id, ...m }) => ({ blob: id, ...m })), tape: 0 });
  };
  const w = Math.min(150, (Math.min(width, 560) - 60) / 2.4);
  return (
    <Roll
      foot={
        <>
          <Label title={where === 'album' ? 'Into the album' : 'Put it in the window'} onPress={() => void go()} style={s.main} />
          <Ink kind="small" faint center>
            It travels by itself. You can go on, or close the app.
          </Ink>
        </>
      }>
      <Ink kind="h1">{film ? 'A short film' : where === 'album' ? 'For the two of us' : 'For the square'}</Ink>
      {photos.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.scroll} contentContainerStyle={s.strip}>
          {photos.map((p, i) => <Print key={p.uri} source={{ uri: p.uri }} width={w} ratio={Math.max(0.74, Math.min(1.45, p.width / p.height))} tilt={(i % 3) * 2.4 - 2.4} />)}
        </ScrollView>
      ) : null}
      {film ? (
        <View style={s.film}><Print source={cover ? { uri: cover } : undefined} width={w} ratio={Math.max(0.6, Math.min(1.6, film.width / film.height))} tilt={-1.6} caption={`${Math.max(1, Math.round(film.ms / 1000))} seconds`} /></View>
      ) : null}
      <LetterPaper value={text} onChange={setText} placeholder="say something about it" max={600} />
      {film ? null : (
        <View style={s.picks}>
          <Pick label="Only the square" on={where === 'square'} onPress={() => setWhere('square')} />
          <Pick label="The square and our album" on={where === 'both'} onPress={() => setWhere('both')} />
          <Pick label={`Only for ${them.name} and me`} on={where === 'album'} onPress={() => setWhere('album')} />
        </View>
      )}
    </Roll>
  );
}
export async function newPhotos() {
  const picked = await choosePhotos(6).catch(() => []);
  if (picked.length) sheet.open(<PostSheet photos={picked} />);
}
export async function newFilm() {
  const f = await chooseFilm().catch(() => undefined);
  if (f === 'long') return slip({ keep: 'camera', title: 'A little shorter', body: `Films may be ${LONGEST_S} seconds long. Trim it in your photos app first.`, ms: 5000 });
  if (f) sheet.open(<PostSheet photos={[]} film={f} />);
}

/* ---------------------------------------------------------- what people say */

function CommentsSheet({ post }: { post: Post }) {
  const t = usePaper();
  const api = useApi();
  const { uid, couple } = useSession();
  const { data, state, setData } = useAsked(api && (() => api.comments(post)), [api, post.id]);
  const [text, setText] = useState('');
  const give = useRef<Give>(null);
  const send = (words: string) => {
    const v = words.trim();
    if (!v || !api) return;
    setText('');
    return () => {
      feel.send();
      api.comment(post, v).then((c) => setData((all) => [...(all ?? []), c]), () => {
        setText(v);
        failed();
      });
    };
  };
  const hold = async (c: Comment) => {
    const may = c.by === uid || post.couple === couple?.id;
    if (may) {
      if (!(await ask({ title: 'Take this down?', body: `“${c.text}”`, yes: 'Take it down', no: 'Leave it' }))) return;
      setData((all) => all?.filter((x) => x.id !== c.id));
      return void api?.uncomment(post, c.id).catch(failed);
    }
    if (await ask({ title: 'Is this not okay?', body: 'We look at it. They do not hear that it was you.', yes: 'Report it', no: 'Never mind' })) {
      await api?.report(post.couple, post.id, c.id, c.text).then(() => slip({ keep: 'letter', title: 'Thank you', body: 'We will look at it.' }), failed);
    }
  };
  return (
    <Roll>
      <Ink kind="h2">What people say</Ink>
      {data?.map((c) => (
        <Press key={c.id} label={`${c.who}: ${c.text}`} onPress={() => void hold(c)} style={s.said}>
          <Face who={outside(c.look)} size={38} tilt={-3} />
          <View style={s.fill}>
            <Ink kind="small" soft>
              {c.who}, {ago(c.at)}
            </Ink>
            <Ink>{c.text}</Ink>
          </View>
        </Press>
      ))}
      {state === 'ok' && !data?.length ? <Ink soft>Nobody has said anything yet.</Ink> : state === 'failed' ? <Ink soft>No signal right now.</Ink> : null}
      <Field give={give} kind="h2" value={text} onChangeText={setText} placeholder="something kind" maxLength={300} accessibilityLabel="Say something kind" returnKeyType="send" onEnter={send} style={{ color: t.ink }} />
      <Label small title="Say it" onPress={() => give.current?.(send)} style={s.main} />
    </Roll>
  );
}
export const openComments = (post: Post) => sheet.open(<CommentsSheet post={post} />);

/* ------------------------------------------------------------- the small menu */

function MenuSheet({ post, profile, ours, onGone }: { post: Post & { leaving?: number }; profile?: Profile; ours: boolean; onGone: () => void }) {
  const api = useApi();
  const line = (title: string, onPress: () => void) => <Stitched key={title} title={title} onPress={onPress} />;
  return (
    <View style={s.menu}>
      {ours
        ? [
            line('Take it down', async () => {
              sheet.close();
              if (!(await ask({ title: 'Take this post down?', yes: 'Take it down', no: 'Leave it' }))) return;
              onGone();
              if (post.leaving !== undefined) return outbox.drop(post.id);
              await api?.deletePost(post).catch(failed);
            }),
          ]
        : [
            line('This is not okay', async () => {
              sheet.close();
              if (await ask({ title: 'Report this post?', body: 'We look at it. They do not hear that it was you.', yes: 'Report it', no: 'Never mind' })) await api?.report(post.couple, post.id, undefined, 'post').then(() => slip({ keep: 'letter', title: 'Thank you', body: 'We will look at it.' }), failed);
            }),
            line(`Never see ${profile?.name ?? 'them'} again`, async () => {
              sheet.close();
              if (!(await ask({ title: `Block ${profile?.name ?? 'them'}?`, body: 'Neither of you sees the other any more. They are not told.', yes: 'Block', no: 'Never mind' }))) return;
              onGone();
              await api?.block(post.couple).catch(failed);
            }),
          ]}
    </View>
  );
}
export const openPostMenu = (post: Post & { leaving?: number }, profile: Profile | undefined, ours: boolean, onGone: () => void) => sheet.open(<MenuSheet post={post} profile={profile} ours={ours} onGone={onGone} />);

/* ----------------------------------------------------------- finding a couple */

export function CoupleLine({ p, note, children, below }: { p: Profile; note?: string; children?: ReactNode; /** Under the name in place of beside it, when it needs the room. */ below?: boolean }) {
  return (
    <View style={below ? undefined : s.said}>
      <View style={below ? undefined : s.fill}>
        <Press label={`${p.name}, ${note ?? `@${p.handle}`}`} onPress={() => { sheet.close(); router.push(`/couple/${p.couple}`); }} style={s.said}>
          <Two profile={p} size={44} />
          <View style={s.fill}>
            <Ink kind="h3">{p.name}</Ink>
            <Ink kind="small" faint numberOfLines={1}>
              {note ?? `@${p.handle}`}
            </Ink>
          </View>
        </Press>
      </View>
      {children}
    </View>
  );
}

function FindSheet() {
  const api = useApi();
  const [text, setText] = useState('');
  const [hit, setHit] = useState<Profile | null>();
  const open = useAsked(api && (() => api.discover()), [api]);
  const look = async (who = text) => {
    if (!who.trim() || !api) return;
    setHit(await api.byHandle(who).then((p) => p ?? null, () => undefined));
  };
  return (
    <Roll>
      <Ink kind="h1">Whose window?</Ink>
      <Field value={text} onChangeText={(v) => { setText(v); setHit(undefined); }} placeholder="@their.name" autoCapitalize="none" autoCorrect={false} returnKeyType="search" onEnter={(x) => void look(x)} accessibilityLabel="Short name of a couple" />
      <Label small title="Look" onPress={() => void look()} style={s.main} />
      {hit ? <CoupleLine p={hit} /> : hit === null ? <Ink soft>Nobody has that name. Is there a dot in it?</Ink> : null}
      {open.data?.length ? (
        <>
          <Ink kind="h3">Open windows</Ink>
          {open.data.map((p) => <CoupleLine key={p.couple} p={p} note={p.bio || `@${p.handle}`} />)}
        </>
      ) : null}
    </Roll>
  );
}
export const openFind = () => sheet.open(<FindSheet />);

/* ------------------------------------------------------------------ the news */

function NewsSheet({ list }: { list: Activity[] }) {
  const api = useApi();
  const wait = useAsked(api && (() => api.followers().then((f) => f.filter((x) => !x.ok))), [api]);
  const people = usePeople([...new Set(list.map((a) => a.from))]);
  return (
    <Roll>
      <Ink kind="h1">At your window</Ink>
      {wait.data?.map(({ profile }) => (
        <CoupleLine key={profile.couple} p={profile} note="would like to look in" below>
          <View style={s.answer}>
            <Label
              small
              title="Let them"
              onPress={() => {
                feel.yay();
                wait.setData((all) => all?.filter((x) => x.profile.couple !== profile.couple));
                void api?.accept(profile.couple).catch(failed);
              }}
            />
            <Stitched
              title="No"
              onPress={() => {
                wait.setData((all) => all?.filter((x) => x.profile.couple !== profile.couple));
                void api?.removeFollower(profile.couple).catch(failed);
              }}
            />
          </View>
        </CoupleLine>
      ))}
      {list.filter((a) => a.k !== 'ask').map((a) => (
        <Press key={a.id} label={`${a.who} ${SQUARE[a.k](a)}`} onPress={() => { sheet.close(); router.push(`/couple/${a.from}`); }} style={s.said}>
          <Two profile={people.get(a.from) ?? { looks: a.looks }} size={38} />
          <View style={s.fill}>
            <Ink>
              <Ink kind="bold">{a.who}</Ink> {SQUARE[a.k](a)}
            </Ink>
            <Ink kind="tiny" faint>
              {ago(a.at)}
            </Ink>
          </View>
        </Press>
      ))}
      {!list.some((a) => a.k !== 'ask') && !wait.data?.length ? <Ink soft>{list.length ? 'That was everybody.' : 'Quiet so far. That is allowed.'}</Ink> : null}
    </Roll>
  );
}
export const openNews = (list: Activity[]) => sheet.open(<NewsSheet list={list} />);

const s = StyleSheet.create({
  scroll: { flexShrink: 1, marginHorizontal: -22 },
  strip: { paddingHorizontal: 26, paddingTop: 18, paddingBottom: 14, gap: 16, alignItems: 'center' },
  middle: { alignItems: 'center' },
  // As high as the picture will be, so nothing jumps when it comes.
  film: { alignItems: 'center', minHeight: 230, justifyContent: 'center' },
  main: { alignSelf: 'center' },
  bio: { fontSize: 18, lineHeight: 25 },
  picks: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 22, rowGap: 8 },
  said: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  fill: { flex: 1 },
  menu: { gap: 20, paddingBottom: 18, alignItems: 'center' },
  answer: { flexDirection: 'row', alignItems: 'center', gap: 22, paddingLeft: 84, paddingTop: 8 },
});
