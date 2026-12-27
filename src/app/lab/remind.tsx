/** Design lab: real reminders, eight seconds from now. /lab/remind */
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { askThePhone, setReminders } from '@/features/out/ring';
import { Ink } from '@/paper/kit';

export default function RemindLab() {
  const [text, setText] = useState('asking the phone');
  useEffect(() => {
    void askThePhone().then(async (ok) => {
      const soon = Date.now() + 8000;
      await setReminders([
        { id: `day:lab${soon}`, at: soon, title: 'Three days in Goa', body: 'One more week.' },
        { id: `eve:lab${soon}`, at: soon + 3000, title: 'Amore’s birthday', body: 'Starts at midnight. Be the first one.' },
      ]);
      setText(ok ? 'two reminders are on their way' : 'the phone said no');
    });
  }, []);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Ink kind="h2">{text}</Ink>
    </View>
  );
}
