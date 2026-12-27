/** Your home screen: what can hang there, as it would look right now, and a way to hang it up without searching. */
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { useThem } from '@/data';
import { preview } from '@/features/out/hang';
import { canPin, pin } from '@/features/out/pin';
import type { WidgetName } from '@/features/out/names';
import { feel } from '@/feel';
import { Ink, rest, Stitched, usePaper } from '@/paper/kit';
import { sheet, slip } from '@/paper/Over';
import { Roll } from '@/paper/Roll';

function Framed({ name, title, width, ratio, can, turn }: { name: WidgetName; title: string; width: number; ratio: number; can: boolean; /** They are painted one after the other, so the sheet comes up without a hitch. */ turn: number }) {
  const t = usePaper();
  const [uri, setUri] = useState<string | null>();
  useEffect(() => {
    let on = true;
    const f = setTimeout(() => void preview(name, ratio).then((u) => on && setUri(u ?? null), () => on && setUri(null)), 260 + turn * 90);
    return () => {
      on = false;
      clearTimeout(f);
    };
  }, [name, ratio, turn]);
  const hang = async () => {
    feel.paper();
    sheet.close();
    if (!(await pin(name))) slip({ keep: 'camera', title: 'Your phone wants you to do it', body: 'Hold a finger on an empty spot of your home screen, choose Widgets, then Mio Amore.', ms: 6500 });
  };
  return (
    <View style={[s.one, { width }]}>
      <View style={[s.frame, { width, height: width / ratio, backgroundColor: t.cream.bg }, rest(t, 2)]}>
        {uri ? (
          <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={220} accessibilityLabel={title} />
        ) : uri === null ? (
          <Ink kind="small" center color={t.cream.ink} style={s.none}>
            Tape a photo into your album first
          </Ink>
        ) : null}
      </View>
      {can && uri ? <Stitched title={title} onPress={() => void hang()} style={s.mid} /> : <Ink kind="bold">{title}</Ink>}
    </View>
  );
}

function WallSheet() {
  const them = useThem();
  const { width } = useWindowDimensions();
  const [can] = useState(canPin);
  const all = Math.min(width, 560) - 44;
  const half = (all - 20) / 2;
  return (
    <Roll>
      <Ink kind="h1">On your home screen</Ink>
      <Ink soft>{can ? `${them.name}, without opening anything. Tap one to hang it up.` : `${them.name}, without opening anything. Hold a finger on an empty spot of your home screen, choose Widgets, then Mio Amore.`}</Ink>
      <View style={s.row}>
        <Framed turn={0} name="Days" title="Your days" width={half} ratio={0.86} can={can} />
        <Framed turn={1} name="Note" title={`A note from ${them.name}`} width={half} ratio={0.86} can={can} />
      </View>
      <View style={s.row}>
        <Framed turn={2} name="Game" title="Your game" width={half} ratio={0.86} can={can} />
        <Framed turn={3} name="Stamp" title={them.here ? `How ${them.name} is` : 'Your person'} width={half} ratio={0.86} can={can} />
      </View>
      <Framed turn={4} name="Ticket" title="The next date" width={all} ratio={1.98} can={can} />
      <Framed turn={5} name="Print" title="Your newest photos" width={half} ratio={0.86} can={can} />
      <Ink kind="small" faint center>
        Make one larger or smaller, it is painted anew for its size.
      </Ink>
    </Roll>
  );
}
export const openWall = () => sheet.open(<WallSheet />);

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 20 },
  one: { alignItems: 'center', gap: 10, alignSelf: 'center' },
  mid: { alignSelf: 'center' },
  frame: { borderRadius: 20, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  none: { paddingHorizontal: 18 },
});
