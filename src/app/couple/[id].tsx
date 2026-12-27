/** One couple's window. */
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSession } from '@/data';
import type { Following, Post } from '@/data/piazza';
import { Picture, PostCard } from '@/features/piazza/PostCard';
import { CoupleLine, openPage } from '@/features/piazza/sheets';
import { useActivity, useApi, useAsked, useMyProfile } from '@/features/piazza/state';
import { outside } from '@/features/piazza/Two';
import { feel } from '@/feel';
import { longDate } from '@/lib/dates';
import { Arrow } from '@/paper/Calendar';
import { Face } from '@/paper/Face';
import { Fibre, Ink, Label, Press, Stitched, usePaper } from '@/paper/kit';
import { ask, slip } from '@/paper/Over';
import { UnderClock } from '@/paper/UnderClock';

export default function Couple() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const t = usePaper();
  const inset = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { couple } = useSession();
  const ours = id === couple?.id;
  const api = useApi();
  // Our own page is shared with the sheet that changes it, so a change is here at once.
  const own = useMyProfile();
  const asked = useAsked(api && !ours ? () => api.profile(id) : undefined, [api, id, ours]);
  const p = ours ? { data: own.profile, state: own.state, again: own.again } : asked;
  const f = useAsked(api && !ours ? () => api.following(id) : undefined, [api, id, ours]);
  const posts = useAsked<Post[] | 'shut'>(api ? () => api.posts(id).catch((e: { code?: string }) => {
    // Behind a closed curtain: not an error, only not for us yet.
    if (e.code === 'permission-denied') return 'shut' as const;
    throw e;
  }) : undefined, [api, id, f.data]);
  // They opened the curtain while we were standing here.
  const { again: askAgain } = f;
  const letIn = useActivity().find((a) => a.k === 'accept' && a.from === id)?.id;
  useEffect(() => {
    if (letIn) void askAgain();
  }, [askAgain, letIn]);
  // Taken down just now: there is nothing left to stand in front of.
  const down = ours && own.state === 'ok' && !own.profile;
  useEffect(() => {
    if (down) router.replace('/piazza');
  }, [down]);
  const guests = useAsked(api && ours ? () => api.followers() : undefined, [api, ours]);
  const [open, setOpen] = useState<string>();
  const who = p.data;
  const list = Array.isArray(posts.data) ? posts.data : [];
  // A hair less than a third, or the third photo may slip into the next row.
  const w = Math.floor(((Math.min(width, 620) - 44 - 20) / 3) * 10) / 10;

  const follow = async () => {
    if (!api || !who) return;
    feel.pop();
    const before = f.data;
    if (f.data === 'no') {
      f.setData((who.open ? 'yes' : 'asked') as Following);
      await api.follow(who).then(f.setData, () => f.setData(before));
    } else if (await ask({ title: `Stop looking in on ${who.name}?`, yes: 'Stop', no: 'Keep looking' })) {
      f.setData('no');
      await api.unfollow(id).catch(() => f.setData(before));
    }
  };
  const one = list.find((x) => x.id === open);
  return (
    <View style={[s.fill, { backgroundColor: t.ground }]}>
      <StatusBar style={t.night ? 'light' : 'dark'} animated />
      <Fibre />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: inset.top + 10, paddingBottom: inset.bottom + 40, gap: 18 }}>
        <View style={s.top}>
          <Arrow to={-1} label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/piazza'))} />
          {ours && who ? <Stitched title="Change it" onPress={openPage} /> : null}
        </View>
        {who ? (
          <View style={s.who}>
            <View style={s.two}>
              {who.looks.slice(0, 2).map((l, i) => (
                <View key={i} style={{ marginLeft: i ? -34 : 0 }}>
                  <Face who={outside(l)} size={138} tilt={i ? 4 : -5} eyes="happy" framed />
                </View>
              ))}
            </View>
            <Ink kind="h1" center>
              {who.name}
            </Ink>
            <Ink kind="small" faint center>
              @{who.handle}
              {who.since ? `, since ${longDate(who.since)}` : ''}
            </Ink>
            {who.bio ? (
              <Ink kind="hand" center>
                {who.bio}
              </Ink>
            ) : null}
            {!ours && f.data ? <Label small tone={f.data === 'no' ? 'cherry' : 'cream'} title={f.data === 'yes' ? 'You look in here' : f.data === 'asked' ? 'You have knocked' : who.open ? 'Look in' : 'Knock'} onPress={() => void follow()} style={s.knock} /> : null}
          </View>
        ) : p.state === 'ok' ? (
          <Ink soft center style={s.pad}>
            This window is closed.
          </Ink>
        ) : null}
        {posts.data === 'shut' ? (
          <Ink soft center style={s.pad}>
            {who?.open ? 'Look in, and you see what they put up.' : 'The curtain is closed. Knock, and they decide.'}
          </Ink>
        ) : one ? (
          <View>
            <PostCard post={one} profile={who} front onGone={() => { setOpen(undefined); void posts.again(); }} />
            <Stitched title="All of them" color={t.soft} onPress={() => setOpen(undefined)} style={s.middle} />
          </View>
        ) : list.length ? (
          <View style={s.grid}>
            {list.map((x, i) => (
              <Press key={x.id} label={x.text || (x.t === 'video' ? 'A film' : 'A photo')} onPress={() => setOpen(x.id)}>
                <View style={s.small} pointerEvents="none">
                  <Picture couple={id} m={{ ...(x.cover ?? x.media[0]), w: 1, h: 1.12 }} width={w} tilt={((i * 5) % 4) - 1.6} />
                </View>
              </Press>
            ))}
          </View>
        ) : posts.state === 'ok' ? (
          <Ink soft center style={s.pad}>
            {ours ? 'Your window is still empty.' : 'Nothing in the window yet.'}
          </Ink>
        ) : null}
        {ours && guests.data?.length ? (
          <View style={s.guests}>
            <Ink kind="h3">Who looks in</Ink>
            {guests.data.filter((g) => g.ok).map((g) => (
              <CoupleLine key={g.profile.couple} p={g.profile}>
                <Stitched
                  title="Not any more"
                  color={t.faint}
                  onPress={async () => {
                    if (!(await ask({ title: `Close the curtain for ${g.profile.name}?`, body: 'They are not told.', yes: 'Close it', no: 'Leave it' }))) return;
                    guests.setData((all) => all?.filter((x) => x.profile.couple !== g.profile.couple));
                    void api?.removeFollower(g.profile.couple).catch(() => slip({ keep: 'fountain', title: 'That did not work' }));
                  }}
                />
              </CoupleLine>
            ))}
          </View>
        ) : null}
      </ScrollView>
      <UnderClock />
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18 },
  who: { alignItems: 'center', gap: 6, paddingHorizontal: 30 },
  two: { flexDirection: 'row' },
  knock: { alignSelf: 'center', marginTop: 8 },
  pad: { paddingHorizontal: 40, paddingTop: 20 },
  guests: { paddingHorizontal: 22, paddingTop: 14, gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 22, maxWidth: 664, alignSelf: 'center', width: '100%' },
  small: { marginBottom: 2 },
  middle: { alignSelf: 'center' },
});
