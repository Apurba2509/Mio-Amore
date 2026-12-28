/** On Home: the seat that has to stay empty, and the note that somebody is only pretending. */
import { useLocalSearchParams } from 'expo-router';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AMORE } from '@/config/brand';
import { session } from '@/data';
import { feel } from '@/feel';
import { Fibre, Ink, rest, Stitched, Tape, usePaper } from '@/paper/kit';

/** Only where there is no server. Everywhere else, whoever has nobody stands on the first page (`Start`) and not in here. */
export const Seat = memo(function Seat() {
  return (
    <View style={s.pad}>
      <Ink kind="h2">The seat next to you is free</Ink>
      <Ink soft>This version lives only on this phone. As soon as its server is running, you can bring {AMORE} here with a code.</Ink>
    </View>
  );
});

/** Over the page of the pretend couple. Honest, and the way out. */
export const Pretend = memo(function Pretend() {
  const { clean } = useLocalSearchParams<{ clean?: string }>();
  const t = usePaper();
  if (clean && process.env.EXPO_PUBLIC_LAB) return null;
  return (
    <View style={s.note}>
      <View style={[s.strip, { backgroundColor: t.cream.bg }, rest(t, 1)]}>
        <View style={s.under}>
          <Fibre card strength={0.8} />
        </View>
        <Ink kind="bold" color={t.cream.ink} style={s.words}>
          Only looking around. {AMORE} is pretending.
        </Ink>
        <Stitched
          title="Begin for real"
          color="#8E2036"
          onPress={() => {
            feel.paper();
            void session.endDemo();
          }}
        />
      </View>
      <Tape style={s.tape} tilt={-3} width={70} />
    </View>
  );
});

const s = StyleSheet.create({
  pad: { paddingHorizontal: 22, gap: 10 },
  note: { paddingHorizontal: 22, paddingTop: 10, marginBottom: -14 },
  strip: { paddingTop: 16, paddingBottom: 12, paddingHorizontal: 18, gap: 6, borderRadius: 2, transform: [{ rotate: '-0.7deg' }] },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  words: { flexShrink: 1 },
  tape: { position: 'absolute', top: -1 },
});
