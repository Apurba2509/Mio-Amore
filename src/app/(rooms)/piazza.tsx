/** The square: windows of other couples, and your own. Newest first, no numbers to compare, and it ends. */
import { FlashList, type FlashListRef, type ViewToken } from '@shopify/flash-list';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { kv, session, useOutbox, useThem } from '@/data';
import { PostCard } from '@/features/piazza/PostCard';
import { newFilm, newPhotos, openFind, openNews, openPage } from '@/features/piazza/sheets';
import { type Shown, useActivity, useApi, useFeed, useMyProfile, usePeople } from '@/features/piazza/state';
import { Two } from '@/features/piazza/Two';
import { Room } from '@/features/Room';
import { buzz } from '@/feel';
import { DOCK_H } from '@/paper/Dock';
import { Fibre, Ink, Keep, Label, Stitched, usePaper } from '@/paper/kit';
import { UnderClock } from '@/paper/UnderClock';
import { useAwake } from '@/scene/clock';

/** Also read by features/out/wake.ts. */
const LOOKED = 'news-seen';

const Square = memo(function Square() {
  const t = usePaper();
  const inset = useSafeAreaInsets();
  const them = useThem();
  const api = useApi();
  const { profile, state, again: askMine } = useMyProfile();
  const feed = useFeed();
  const news = useActivity();
  const awake = useAwake();
  const [seen, setSeen] = useState(() => Number(kv.get(LOOKED) ?? 0));
  const fresh = news.filter((a) => a.at > seen).length;

  // Whose posts are these? Asked once for every couple.
  const who = useMemo(() => [...new Set(feed.posts?.map((p) => p.couple) ?? [])], [feed.posts]);
  const people = usePeople(who);
  const [pulled, setPulled] = useState(false);
  const [front, setFront] = useState<string>();
  const onLook = useRef(({ viewableItems }: { viewableItems: ViewToken<Shown>[] }) => setFront(viewableItems[Math.floor(viewableItems.length / 2)]?.item.id)).current;

  // What we just posted is on top, but the list keeps its place, and that hides it. So glide up
  // to it, when the sheet is gone and the list has found its place again.
  const list = useRef<FlashListRef<Shown>>(null);
  const going = useOutbox().length;
  const before = useRef(going);
  useEffect(() => {
    const more = going > before.current;
    before.current = going;
    if (!more) return;
    const f = setTimeout(() => list.current?.scrollToOffset({ offset: 0, animated: true }), 340);
    return () => clearTimeout(f);
  }, [going]);

  const { remove } = feed;
  const render = useCallback(({ item }: { item: Shown }) => <PostCard post={item} profile={people.get(item.couple) ?? (item.couple === profile?.couple ? profile : undefined)} front={awake && item.id === front} onGone={remove} />, [awake, front, people, profile, remove]);

  const head = (
    <View style={[s.head, { paddingTop: inset.top + 14 }]}>
      <View style={s.top}>
        <Ink kind="hello">La piazza</Ink>
        {profile ? (
          <View style={s.icons}>
            <Pressable accessibilityRole="button" accessibilityLabel="Find a couple" hitSlop={8} onPress={openFind} onPressIn={() => buzz('tick')}>
              <Svg width={30} height={30} viewBox="0 0 30 30">
                <Circle cx={13} cy={13} r={8.4} stroke={t.ink} strokeWidth={2.2} fill="none" />
                <Path d="M19.4 19.2C21.6 21 23.8 23.2 25.6 25.6" stroke={t.ink} strokeWidth={2.8} strokeLinecap="round" />
              </Svg>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={fresh ? `News, ${fresh} new` : 'News'} hitSlop={8} onPressIn={() => buzz('tick')} onPress={() => { openNews(news); const now = Date.now(); kv.set(LOOKED, String(now)); setSeen(now); }}>
              <Svg width={30} height={30} viewBox="0 0 30 30">
                <Path d="M6.4 20.6C8.6 18.6 8.4 15.6 8.8 12.4C9.2 8.8 11.4 6.6 15 6.6S20.8 8.8 21.2 12.4C21.6 15.6 21.4 18.6 23.6 20.6C18 21.6 12 21.6 6.4 20.6ZM12.6 23.4C13 25.4 17 25.4 17.4 23.4M15 6.4V3.8" stroke={t.ink} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
              </Svg>
              {fresh ? <View style={[s.dot, { backgroundColor: t.cherry }]} /> : null}
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Your own window" hitSlop={8} onPress={() => router.push(`/couple/${profile.couple}`)} onPressIn={() => buzz('tick')}>
              <Two profile={profile} size={36} />
            </Pressable>
          </View>
        ) : null}
      </View>
      {profile ? (
        <View style={s.add}>
          <Label small title="Put up a photo" tone="butter" onPress={() => void newPhotos()} />
          <Stitched title="or a short film" onPress={() => void newFilm()} style={s.film} />
        </View>
      ) : null}
    </View>
  );

  /* ---------------------------------------------------- before the first time */
  if (!profile) {
    const why = !them.here ? { title: 'It takes two to have a window here', body: 'Couples show each other small things on the square. Bring your person first.' } : !api ? { title: 'No water in the fountain yet', body: session.hasCloud ? 'You are only on this phone so far. Keep your place first.' : 'The square needs the server. This version lives only on this phone.' } : state === 'failed' ? { title: 'The square is out of reach', body: 'No signal, most likely.' } : undefined;
    return (
      <View style={[s.fill, { backgroundColor: t.ground }]}>
        <StatusBar style={t.night ? 'light' : 'dark'} animated />
        <Fibre />
        {head}
        <View style={[s.first, { paddingBottom: DOCK_H + inset.bottom + 20 }]}>
          <Keep name="fountain" size={210} />
          {why ? (
            <>
              <Ink kind="h2" center>
                {why.title}
              </Ink>
              <Ink soft center>
                {why.body}
              </Ink>
              {state === 'failed' && api ? <Stitched title="Try again" onPress={() => void askMine()} style={s.middle} /> : null}
            </>
          ) : state === 'asking' ? null : (
            <>
              <Ink kind="h2" center>
                A square with a fountain, and windows all around
              </Ink>
              <Ink soft center>
                Behind every window live two people. You show what you want to show, to whom you want to show it. Nothing private ever comes here by itself.
              </Ink>
              <Label title="Open your window" onPress={openPage} style={s.middle} />
            </>
          )}
        </View>
      </View>
    );
  }
  return (
    <View style={[s.fill, { backgroundColor: t.ground }]}>
      <StatusBar style={t.night ? 'light' : 'dark'} animated />
      <Fibre />
      <FlashList
        ref={list}
        data={feed.posts ?? []}
        renderItem={render}
        keyExtractor={(p) => p.id}
        getItemType={(p) => (p.t === 'video' ? 'film' : p.media.length > 1 ? 'many' : 'one')}
        extraData={render}
        ListHeaderComponent={head}
        ListEmptyComponent={feed.state === 'asking' ? null : (
          <View style={s.empty}>
            <Ink kind="h2" center>
              Quiet on the square
            </Ink>
            <Ink soft center>
              Put up the first photo, or look for a couple you know.
            </Ink>
            <Stitched title="Look around" onPress={openFind} style={s.middle} />
          </View>
        )}
        ListFooterComponent={feed.posts?.length ? (
          <Ink kind="small" faint center style={s.end}>
            That is all. Go and look at each other.
          </Ink>
        ) : null}
        onViewableItemsChanged={onLook}
        viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
        refreshControl={<RefreshControl refreshing={pulled} onRefresh={() => { setPulled(true); void feed.again().finally(() => setPulled(false)); }} tintColor={t.thread} colors={[t.cherry]} progressBackgroundColor={t.cream.bg} progressViewOffset={inset.top} />}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: DOCK_H + inset.bottom + 30 }}
      />
      <UnderClock />
    </View>
  );
});
export default function Page() {
  return <Room><Square /></Room>;
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  head: { paddingHorizontal: 22, gap: 14, paddingBottom: 8 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  icons: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  dot: { position: 'absolute', right: 1, top: 1, width: 10, height: 10, borderRadius: 5 },
  add: { flexDirection: 'row', alignItems: 'flex-start', gap: 20, flexWrap: 'wrap', rowGap: 10 },
  film: { marginTop: 9 },
  first: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 36, gap: 12 },
  middle: { alignSelf: 'center', marginTop: 6 },
  empty: { alignItems: 'center', gap: 10, paddingHorizontal: 40, paddingTop: 60 },
  end: { paddingVertical: 26 },
});
