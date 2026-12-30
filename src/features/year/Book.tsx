/** The little red book of a year, as it lies on a page or stands in the album. */
import { StyleSheet, View } from 'react-native';

import { Ink, rest, usePaper } from '@/paper/kit';

export function Book({ year, names, w }: { year: number; names?: string; w: number }) {
  const t = usePaper();
  const h = w * 1.28;
  return (
    <View style={[{ width: w, height: h, backgroundColor: '#8E2036', borderRadius: 3, borderTopRightRadius: 6, borderBottomRightRadius: 6 }, rest(t, 2)]}>
      <View style={[s.spine, { width: w * 0.1 }]} />
      <View style={[s.rim, { left: w * 0.17, right: w * 0.07, top: w * 0.08, bottom: w * 0.08 }]} />
      <View style={[s.title, { left: w * 0.1 }]}>
        <Ink kind="hello" center color="#F6DFA4" maxFontSizeMultiplier={1} style={{ fontSize: w * 0.2, lineHeight: w * 0.29 }}>
          Our
        </Ink>
        <Ink kind="big" center color="#F6DFA4" maxFontSizeMultiplier={1} style={{ fontSize: w * 0.26, lineHeight: w * 0.3 }}>
          {year}
        </Ink>
        {names ? (
          <Ink kind="handSmall" center color="#F2CDC2" maxFontSizeMultiplier={1} style={{ marginTop: w * 0.05 }}>
            {names}
          </Ink>
        ) : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  spine: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#6E1629', borderTopLeftRadius: 3, borderBottomLeftRadius: 3 },
  rim: { position: 'absolute', borderWidth: 1.3, borderColor: '#F6DFA4', borderStyle: 'dashed', borderRadius: 3, opacity: 0.7 },
  title: { position: 'absolute', right: 0, top: 0, bottom: 0, justifyContent: 'center' },
});
