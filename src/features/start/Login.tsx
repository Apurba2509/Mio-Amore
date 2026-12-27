/** Email and password, on two ruled lines. And the sheet that asks for them later. */
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { session } from '@/data';
import { feel } from '@/feel';
import { Field, Shake } from '@/paper/forms';
import { Ink, Label, Stitched, Thread, usePaper } from '@/paper/kit';
import { sheet } from '@/paper/Over';

import { sayTrouble } from './trouble';

export const looksRight = (email: string, password: string) => /\S+@\S+\.\S+/.test(email.trim()) && password.length >= 8;

export function EmailAndPassword({ email, password, onEmail, onPassword, fresh, busy, n }: { email: string; password: string; onEmail: (s: string) => void; onPassword: (s: string) => void; /** Choosing a new password, not typing an old one. */ fresh?: boolean; busy: boolean; /** Add one to shake. */ n: number }) {
  const t = usePaper();
  const [seen, setSeen] = useState(false);
  return (
    <Shake n={n}>
      <View style={s.fields}>
        <Field kind="h2" value={email} onChangeText={onEmail} placeholder="email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType={fresh ? 'emailAddress' : 'username'} editable={!busy} accessibilityLabel="Email" style={s.small} />
        <View>
          <Field kind="h2" value={password} onChangeText={onPassword} placeholder={fresh ? 'a password, at least 8 letters' : 'password'} secureTextEntry={!seen} autoCapitalize="none" autoCorrect={false} autoComplete={fresh ? 'new-password' : 'current-password'} textContentType={fresh ? 'newPassword' : 'password'} editable={!busy} accessibilityLabel="Password" style={[s.small, s.room]} />
          <View style={s.eye}>
            <Stitched title={seen ? 'hide' : 'show'} color={t.faint} onPress={() => setSeen(!seen)} />
          </View>
        </View>
      </View>
    </Shake>
  );
}

/** Making the key takes a few seconds on purpose: that is what makes it strong. The thread shows how far it is. */
export const Making = ({ part, width }: { part: number; width: number }) => (part > 0 ? <Thread width={Math.max(12, width * part)} /> : <View style={s.quiet} />);

/** For somebody who began on this phone only, and now wants to keep it or bring their person. */
function KeepSheet() {
  const { width } = useWindowDimensions();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [part, setPart] = useState(0);
  const [n, setN] = useState(0);
  const go = async () => {
    if (busy) return;
    if (!looksRight(email, password)) {
      feel.oops();
      return setN(n + 1);
    }
    setBusy(true);
    try {
      await session.keep(email, password, setPart);
      feel.yay();
      sheet.close();
    } catch (e) {
      sayTrouble(e);
      setBusy(false);
      setPart(0);
    }
  };
  return (
    <View style={s.sheet}>
      <Ink kind="h1">Keep your place</Ink>
      <Ink soft>Then nothing is lost when a phone is, and your person can join you. Everything you already made comes along.</Ink>
      <EmailAndPassword email={email} password={password} onEmail={setEmail} onPassword={setPassword} fresh busy={busy} n={n} />
      <Making part={busy ? part : 0} width={Math.min(width, 560) - 44} />
      <Label title={busy ? 'Making your key' : 'Keep it safe'} onPress={() => void go()} style={s.main} />
    </View>
  );
}
export const openKeep = () => sheet.open(<KeepSheet />);

const s = StyleSheet.create({
  fields: { gap: 12 },
  small: { fontSize: 19, lineHeight: 26, paddingVertical: 6 },
  room: { paddingRight: 52 },
  eye: { position: 'absolute', right: 0, bottom: 10 },
  quiet: { height: 6 },
  sheet: { gap: 14, paddingBottom: 14 },
  main: { alignSelf: 'center' },
});
