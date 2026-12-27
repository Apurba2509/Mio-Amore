/** For both of us, or just me for now. And if it is a secret: when may they see it? Used wherever something is shared. */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import type { Day } from '@/data/types';
import { addDays, dateOf, dayOf } from '@/lib/dates';
import { Calendar } from '@/paper/Calendar';
import { ForWhom, Pick } from '@/paper/forms';
import { Ink } from '@/paper/kit';

export interface Kept {
  justMe: boolean;
  /** Opens by itself then. 0: only when I show it. */
  opens: number;
  /** They see a wrapped parcel until then. */
  parcel: boolean;
}
export const SHARED: Kept = { justMe: false, opens: 0, parcel: false };

export const at = (day: Day, hour: number) => {
  const d = dateOf(day);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour).getTime();
};

export function Secret({ value, onChange, them }: { value: Kept; onChange: (k: Kept) => void; them: string }) {
  const today = dayOf();
  const [how, setHow] = useState<'me' | 'morning' | 'day'>(() => (!value.opens ? 'me' : value.opens === at(addDays(today, 1), 7) ? 'morning' : 'day'));
  const [day, setDay] = useState<Day>(() => (value.opens ? dayOf(value.opens) : addDays(today, 7)));
  const set = (h: typeof how, d: Day = day) => {
    setHow(h);
    setDay(d);
    onChange({ ...value, opens: h === 'me' ? 0 : h === 'morning' ? at(addDays(today, 1), 7) : at(d, 9) });
  };
  return (
    <View style={s.all}>
      <ForWhom justMe={value.justMe} them={them} onChange={(justMe) => { setHow('me'); onChange({ justMe, opens: 0, parcel: false }); }} />
      {value.justMe ? (
        <Animated.View entering={FadeIn.duration(240)} style={s.all}>
          <Ink kind="h3">When may {them} see it?</Ink>
          <View style={s.picks}>
            <Pick label="When I show it" on={how === 'me'} onPress={() => set('me')} />
            <Pick label="Tomorrow morning" on={how === 'morning'} onPress={() => set('morning')} />
            <Pick label="On a day" on={how === 'day'} onPress={() => set('day')} />
          </View>
          {how === 'day' ? <Calendar value={day} onChange={(d) => set('day', d)} from={addDays(today, 1)} /> : null}
          {how !== 'me' ? (
            <View style={s.picks}>
              <Pick label="Say nothing" on={!value.parcel} onPress={() => onChange({ ...value, parcel: false })} />
              <Pick label="Leave a wrapped parcel" on={value.parcel} onPress={() => onChange({ ...value, parcel: true })} />
            </View>
          ) : null}
        </Animated.View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({ all: { gap: 12 }, picks: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, rowGap: 8 } });
