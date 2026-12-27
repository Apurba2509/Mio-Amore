/** One memory in the album: prints taped down, a few words in pencil next to them. */
import { memo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { useMe, useThem } from '@/data';
import type { Photo } from '@/data/types';
import { usePicture } from '@/features/photos';
import { relativeDay } from '@/lib/dates';
import { Fibre, Ink, Press, Print, rest, usePaper } from '@/paper/kit';
import { Portrait } from '@/paper/portrait';

import type { Memory } from './months';

const lean = (id: string, i: number) => (((id.charCodeAt(id.length - 1 - i) * 13 + i * 29) % 17) - 8) * 0.55;

export function Shot({ photo, width, tilt, caption, onPress, tape, loved }: { photo: Photo; width: number; tilt: number; caption?: string; onPress?: () => void; tape?: boolean; loved?: boolean }) {
  const source = usePicture(photo.blob) ?? (photo.tiny ? { uri: photo.tiny } : undefined);
  const ratio = Math.max(0.74, Math.min(1.45, photo.w / photo.h || 1));
  const t = usePaper();
  // Its place is kept while it is still on its way, so nothing jumps.
  if (!source) return <View style={{ width, height: width / ratio + width * 0.2, backgroundColor: t.photo, opacity: 0.5, transform: [{ rotate: `${tilt}deg` }] }} />;
  return <Print source={source} width={width} ratio={ratio} tilt={tilt} caption={caption} tape={tape} loved={loved} onPress={onPress && (() => onPress())} />;
}

export const Spread = memo(function Spread({ m, side, loved, onOpen }: { m: Memory; side: 0 | 1; loved: boolean; onOpen: (id: string) => void }) {
  const t = usePaper();
  const { width } = useWindowDimensions();
  const me = useMe();
  const them = useThem();
  const page = Math.min(width, 620) - 44;
  const { photos, title, note, day } = m.d;
  const by = m.by === me.uid ? me : them;
  const open = () => onOpen(m.id);
  const n = photos.length;
  const [a, b, c] = photos;
  const words = (
    <View style={[s.words, n === 1 && (side ? s.toRight : s.toLeft)]}>
      <View style={s.when}>
        <Portrait cast={{ ...by.look, eyes: 'dot', mouth: 'w', blush: 1 }} size={24} crop="face" />
        <Ink kind="tiny" faint>
          {relativeDay(day)}
          {m.d.place?.name ? `, ${m.d.place.name}` : ''}
        </Ink>
        {m.me ? (
          <Ink kind="tiny" color={t.night ? '#F08A98' : t.cherry}>
            only you
          </Ink>
        ) : null}
      </View>
      {n === 0 && title ? <Ink kind="h3">{title}</Ink> : null}
      {note ? <Ink kind="hand">{note}</Ink> : null}
    </View>
  );
  if (!n) {
    return (
      <Press label={title || note || 'A memory'} tilt={lean(m.id, 0) * 0.3} onPress={open} style={[s.scrap, { backgroundColor: t.cream.bg, width: page * 0.82, alignSelf: side ? 'flex-end' : 'flex-start' }, rest(t, 1)]}>
        <View style={s.under}>
          <Fibre card strength={0.8} />
        </View>
        {title ? (
          <Ink kind="h3" color={t.cream.ink}>
            {title}
          </Ink>
        ) : null}
        {note ? (
          <Ink kind="hand" color={t.cream.ink}>
            {note}
          </Ink>
        ) : null}
        <Ink kind="tiny" color="#94766B">
          {relativeDay(day)}
          {m.me ? ', only you' : ''}
        </Ink>
      </Press>
    );
  }
  if (n === 1) {
    const wide = a.w > a.h * 1.15;
    const w = page * (wide ? 0.86 : 0.62);
    return (
      <View style={[s.one, { flexDirection: wide ? 'column' : side ? 'row-reverse' : 'row', alignItems: wide ? (side ? 'flex-end' : 'flex-start') : 'flex-end' }]}>
        <Shot photo={a} width={w} tilt={lean(m.id, 0)} caption={title} onPress={open} loved={loved} />
        <View style={wide ? { width: w } : s.beside}>{words}</View>
      </View>
    );
  }
  if (n === 2) {
    const w = page * 0.56;
    return (
      <View style={s.many}>
        <View style={{ height: w * 1.42 + 24 }}>
          <View style={[s.at, side ? { right: 0 } : { left: 0 }]}>
            <Shot photo={a} width={w} tilt={lean(m.id, 0) - 3} onPress={open} />
          </View>
          <View style={[s.at, { top: 34 }, side ? { left: 0 } : { right: 0 }]}>
            <Shot photo={b} width={w * 0.9} tilt={lean(m.id, 1) + 3} caption={title} onPress={open} loved={loved} />
          </View>
        </View>
        {words}
      </View>
    );
  }
  const w = page * 0.6;
  return (
    <View style={s.many}>
      <View style={{ height: w * 1.95 }}>
        <View style={[s.at, side ? { right: 0 } : { left: 0 }]}>
          <Shot photo={a} width={w} tilt={lean(m.id, 0) - 2} onPress={open} />
        </View>
        <View style={[s.at, { top: 44 }, side ? { left: 0 } : { right: 0 }]}>
          <Shot photo={b} width={w * 0.7} tilt={lean(m.id, 1) + 4} onPress={open} />
        </View>
        <View style={[s.at, { top: w * 0.86 }, side ? { right: page * 0.3 } : { left: page * 0.3 }]}>
          <Shot photo={c} width={w * 0.86} tilt={lean(m.id, 2)} caption={title || undefined} onPress={open} loved={loved} />
        </View>
        {n > 3 ? (
          <View style={[s.more, { backgroundColor: t.butter.bg }, side ? { left: 6 } : { right: 6 }]}>
            <Ink kind="h3" color={t.butter.ink}>
              +{n - 3}
            </Ink>
          </View>
        ) : null}
      </View>
      {words}
    </View>
  );
});

const s = StyleSheet.create({
  words: { gap: 3, flexShrink: 1 },
  toLeft: {},
  toRight: {},
  when: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  scrap: { padding: 16, gap: 6, borderRadius: 2 },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  one: { gap: 16 },
  beside: { flex: 1, paddingBottom: 26 },
  many: { gap: 10 },
  at: { position: 'absolute', top: 12 },
  more: { position: 'absolute', bottom: 24, width: 48, height: 48, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '6deg' }], borderRadius: 3 },
});
