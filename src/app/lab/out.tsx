/** Design lab: every picture that is shown outside the app. /lab/out */
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { kv } from '@/data';
import type { Look } from '@/data/look';
import { refreshWidgets } from '@/features/out/hang';
import { momentOf, paintDays, paintFace, paintPrint, paintStamp, paintTicket } from '@/features/out/paint';
import { place } from '@/features/out/Widgets';
import { faceFor } from '@/features/home/casting';
import { Ink } from '@/paper/kit';

const url = (b?: Uint8Array) => {
  if (!b) return undefined;
  let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return `data:image/jpeg;base64,${btoa(s)}`;
};
const ME: Look = { coat: 'cocoa', wear: 'scarf', dye: 'marina' };
const THEM: Look = { coat: 'honey', wear: 'bow', dye: 'cherry' };
const me = { ...ME, eyes: 'dot', mouth: 'w', blush: 1 } as const;
const them = { ...THEM, eyes: 'happy', mouth: 'smile', blush: 2 } as const;

export default function OutLab() {
  const [hung, setHung] = useState('hanging up');
  useEffect(() => {
    const t = performance.now();
    void refreshWidgets().then(() => setHung(`${place ?? 'no place'}: ${kv.get('widget:Days') ? 'the widgets are up' : 'nothing hung'}, ${Math.round(performance.now() - t)} ms`));
  }, []);
  const [pics, setPics] = useState<{ uri?: string; w: number; h: number; ms: number }[]>([]);
  useEffect(() => {
    void (async () => {
      const add = async (w: number, h: number, p: () => Promise<Uint8Array | undefined>) => {
        const t = performance.now();
        const uri = url(await p());
        const ms = Math.round(performance.now() - t);
        setPics((all) => [...all, { uri, w, h, ms }]);
      };
      const sun = { rise: 6.2, set: 17.1 };
      for (const [hour, days] of [[6.4, 7], [11, 496], [17, 1204], [22, 100]] as const) await add(170, hour === 11 ? 200 : 170, () => paintDays({ days, me, them, moment: momentOf(hour, sun), w: 560, h: hour === 11 ? 660 : 560 }));
      await add(350, 165, () => paintTicket({ big: '6', unit: 'sleeps', title: 'Something from Amore', when: 'Saturday, 2 January', tone: 'marina', pair: [me, them], w: 960, h: 452 }));
      await add(350, 210, () => paintTicket({ big: '124', unit: 'days', title: 'Two weeks in Portugal with the old camera and no plan', when: 'Friday, 30 April', tone: 'butter', pair: [me, them], w: 960, h: 576 }));
      await add(170, 170, () => paintStamp({ cast: { ...THEM, ...faceFor('cozy') }, tone: 'cream', title: 'Amore is cozy', note: 'rain on the window, chai in hand', w: 560, h: 560 }));
      await add(170, 200, () => paintStamp({ cast: { ...THEM, ...faceFor('missing') }, tone: 'marina', title: 'Amore misses you', w: 560, h: 660 }));
      await add(170, 170, () => paintPrint({ photo: require('#/assets/demo/wheel.jpg') as number, caption: 'stuck at the top', w: 560, h: 560 }));
      await add(170, 200, () => paintPrint({ photo: require('#/assets/demo/swim.jpg') as number, w: 560, h: 660 }));
      await add(80, 80, () => paintFace(them, 256));
      await add(80, 80, () => paintFace({ ...THEM, eyes: 'happy', mouth: 'kiss', blush: 2 }, 256, 'blush'));
    })().catch((e) => console.error(e));
  }, []);
  return (
    <ScrollView contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, padding: 14, backgroundColor: '#5B7F8C' }}>
      <Ink kind="tiny" color="#fff" style={{ width: '100%', paddingTop: 40 }}>
        {hung}
      </Ink>
      {pics.map((p, i) => (
        <View key={i}>
          <Image source={{ uri: p.uri }} style={{ width: p.w, height: p.h, borderRadius: 22 }} contentFit="cover" />
          <Ink kind="tiny" color="#fff">{`${p.ms} ms`}</Ink>
        </View>
      ))}
    </ScrollView>
  );
}
