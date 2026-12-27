/** One post on the square: a print or a film, who it is from, and what they say about it. */
import { router } from 'expo-router';
import { memo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, useTapGesture } from 'react-native-gesture-handler';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { useSession } from '@/data';
import type { Media, Profile } from '@/data/piazza';
import { buzz, feel } from '@/feel';
import { ago } from '@/lib/dates';
import { burst } from '@/paper/Burst';
import { Ink, Keep, Print, Thread, usePaper } from '@/paper/kit';

import { Film } from './Film';
import { openComments, openPostMenu } from './sheets';
import { type Shown, useApi, useAsked, useMedia } from './state';
import { Two } from './Two';

const shape = (m: Media) => Math.max(0.72, Math.min(1.5, m.w / m.h || 1));

export function Picture({ couple, m, width, tilt, caption }: { couple: string; m: Media; width: number; tilt: number; caption?: string }) {
  const t = usePaper();
  const uri = useMedia(couple, m);
  // What came with the app is a number on phones and an object in a browser.
  const source = typeof uri === 'string' ? { uri } : uri ?? (m.tiny ? { uri: m.tiny } : undefined);
  if (!source) return <View style={{ width, height: width / shape(m) + 30, backgroundColor: t.photo, opacity: 0.4 }} />;
  return <Print source={source} width={width} ratio={shape(m)} tilt={tilt} tape={false} caption={caption} />;
}

function Moving({ couple, m, cover, width, playing }: { couple: string; m: Media; cover?: Media; width: number; playing: boolean }) {
  const uri = useMedia(couple, m);
  const first = useMedia(couple, cover);
  if (uri === undefined) return cover ? <Picture couple={couple} m={cover} width={width} tilt={0} /> : <View style={{ width, height: width / shape(m) }} />;
  return <Film uri={uri} poster={first ?? cover?.tiny} width={width} ratio={shape(m)} playing={playing} />;
}

export const PostCard = memo(function PostCard({ post, profile, front, onGone }: { post: Shown; profile?: Profile; /** In the middle of the screen: films may play. */ front: boolean; onGone: (id: string) => void }) {
  const t = usePaper();
  const api = useApi();
  const { couple } = useSession();
  const { width } = useWindowDimensions();
  const ours = post.couple === couple?.id;
  const leaving = post.leaving !== undefined;
  const loves = useAsked(api && !leaving ? () => api.loves(post) : undefined, [api, post.id, leaving]);
  const [mine, setMine] = useState<boolean>();
  const loved = mine ?? loves.data?.mine ?? false;
  const n = (loves.data?.n ?? 0) + (mine === undefined ? 0 : Number(mine) - Number(loves.data?.mine ?? false));
  const [page, setPage] = useState(0);
  const w = Math.min(width, 620) - 44;
  const tilt = (((post.id.charCodeAt(post.id.length - 1) * 7) % 9) - 4) * 0.32;

  const love = (on: boolean, x?: number, y?: number) => {
    if (leaving || on === loved) return;
    setMine(on);
    if (on) {
      feel.kiss();
      burst({ kind: 'hearts', n: 9, x, y });
    } else feel.tick();
    // The heart is there at once. If it did not arrive, it quietly goes away again.
    api?.love(post, on).catch(() => setMine(!on));
  };
  const twice = useTapGesture({
    numberOfTaps: 2,
    onDeactivate: (e) => {
      'worklet';
      if (!e.canceled) scheduleOnRN(love, true, e.absoluteX, e.absoluteY);
    },
  });
  const goTo = () => router.push(`/couple/${post.couple}`);
  return (
    <View style={s.card}>
      <View style={s.head}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${profile?.name ?? 'A couple'}, ${ago(post.at)}`} onPress={goTo} onPressIn={() => buzz('tick')} style={s.who}>
          {profile ? <Two key={profile.couple} profile={profile} /> : null}
          <View style={s.fill}>
            <Ink kind="h3" numberOfLines={1}>
              {ours ? 'You two' : profile?.name ?? ''}
            </Ink>
            <Ink kind="tiny" faint>
              {leaving ? 'on its way' : ago(post.at)}
            </Ink>
          </View>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="More" hitSlop={14} onPress={() => openPostMenu(post, profile, ours, () => onGone(post.id))}>
          <Svg width={24} height={12}>
            <Path d="M4 6.2l0.1 0M12 5.8l0.1 0M20 6.2l0.1 0" stroke={t.soft} strokeWidth={4} strokeLinecap="round" />
          </Svg>
        </Pressable>
      </View>
      <GestureDetector gesture={twice}>
        <View>
          {post.t === 'video' ? (
            <View style={s.one}>
              <Moving couple={post.couple} m={post.media[0]} cover={post.cover} width={Math.min(w, shape(post.media[0]) < 0.9 ? w * 0.82 : w)} playing={front} />
            </View>
          ) : post.media.length === 1 ? (
            <View style={s.one}>
              <Picture couple={post.couple} m={post.media[0]} width={w} tilt={tilt} />
            </View>
          ) : (
            <>
              <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={s.pages} onScroll={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / (w + 44)))} scrollEventThrottle={32}>
                {post.media.map((m, i) => (
                  <View key={m.id} style={{ width: w + 44, alignItems: 'center', justifyContent: 'center' }}>
                    <Picture couple={post.couple} m={m} width={w} tilt={i % 2 ? -tilt : tilt} />
                  </View>
                ))}
              </ScrollView>
              <View style={s.dots}>
                {post.media.map((m, i) => <View key={m.id} style={{ width: i === page ? 16 : 7, height: 2.4, borderRadius: 1, backgroundColor: i === page ? t.thread : t.line }} />)}
              </View>
            </>
          )}
        </View>
      </GestureDetector>
      {leaving ? (
        <Thread width={Math.max(14, w * (post.leaving ?? 0))} />
      ) : (
        <View style={s.acts}>
          <Pressable accessibilityRole="button" accessibilityLabel={loved ? 'You love it' : 'Love it'} accessibilityState={{ selected: loved }} hitSlop={10} onPress={(e) => love(!loved, e.nativeEvent.pageX, e.nativeEvent.pageY)} style={s.act}>
            {loved ? (
              <Keep name="heart" size={34} />
            ) : (
              <Svg width={34} height={34} viewBox="0 0 34 34">
                <Path d="M17 27.4C9.4 21.6 5.8 17.6 5.8 13.2C5.8 9.6 8.4 7.4 11.4 7.4C13.8 7.4 15.9 8.8 17 11.2C18.1 8.8 20.2 7.4 22.6 7.4C25.6 7.4 28.2 9.6 28.2 13.2C28.2 17.6 24.6 21.6 17 27.4Z" stroke={t.soft} strokeWidth={2.2} strokeDasharray="5 3.4" strokeLinecap="round" fill="none" />
              </Svg>
            )}
            {n ? (
              <Ink kind="small" soft>
                {n}
              </Ink>
            ) : null}
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="What people say" hitSlop={10} onPress={() => openComments(post)} onPressIn={() => buzz('tick')} style={s.act}>
            <Svg width={32} height={32} viewBox="0 0 32 32">
              <Path d="M5.6 8.4C12 7.4 20 7.6 26.6 8.2C27 12.4 26.8 17 26.4 20.8C22.4 21.4 19 21.4 15.8 21.2L10.4 26.4L10.6 21.2C8.8 21.2 7.2 21 5.8 20.6C5.2 16.8 5.2 12.4 5.6 8.4Z" stroke={t.soft} strokeWidth={2.1} strokeLinejoin="round" fill="none" />
            </Svg>
          </Pressable>
        </View>
      )}
      {post.text ? <Ink>{post.text}</Ink> : null}
    </View>
  );
});

const s = StyleSheet.create({
  fill: { flex: 1 },
  card: { paddingHorizontal: 22, paddingVertical: 14, gap: 10, width: '100%', maxWidth: 664, alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9 },
  one: { alignItems: 'center' },
  pages: { marginHorizontal: -22 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 7, marginTop: 10 },
  acts: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  act: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 36 },
});
