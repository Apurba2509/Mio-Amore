/** On Home, while the place next to you is empty: your code, and a way to enter theirs. */
import { useLocalSearchParams } from 'expo-router';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AMORE } from '@/config/brand';
import { session, useSession } from '@/data';
import { feel } from '@/feel';
import { Fibre, Ink, Label, rest, Stitched, Tape, usePaper } from '@/paper/kit';

import { CodeTag, shareCode } from './Code';
import { openEnter } from './Enter';
import { openKeep } from './Login';
import { sayTrouble } from './trouble';

export const Seat = memo(function Seat() {
  const { code, local } = useSession();
  if (!session.hasCloud) {
    return (
      <View style={s.pad}>
        <Ink kind="h2">The seat next to you is free</Ink>
        <Ink soft>This version lives only on this phone. As soon as its server is running, you can bring {AMORE} here with a code.</Ink>
      </View>
    );
  }
  if (local) {
    return (
      <View style={s.pad}>
        <Ink kind="h2">The seat next to you is free</Ink>
        <Ink soft>Everything is only on this phone so far. Keep your place first, then bring your person.</Ink>
        <Label title={`Bring ${AMORE} here`} onPress={openKeep} style={s.main} />
      </View>
    );
  }
  return (
    <View style={s.pad}>
      <Ink kind="h2">The seat next to you is free</Ink>
      <Ink soft>Give this to your person. When they enter it, they are in the water with you.</Ink>
      <View style={s.tag}>
        <CodeTag code={code} />
      </View>
      <Label title="Send it to them" style={s.main} onPress={() => (code ? void shareCode(code) : void session.freshCode().catch(sayTrouble))} />
      <Stitched title="They gave me one" onPress={openEnter} style={s.middle} />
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
  tag: { paddingVertical: 8 },
  main: { alignSelf: 'center', marginTop: 4 },
  middle: { alignSelf: 'center', marginTop: 4 },
  note: { paddingHorizontal: 22, paddingTop: 10, marginBottom: -14 },
  strip: { paddingTop: 16, paddingBottom: 12, paddingHorizontal: 18, gap: 6, borderRadius: 2, transform: [{ rotate: '-0.7deg' }] },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  words: { flexShrink: 1 },
  tape: { position: 'absolute', top: -1 },
});
