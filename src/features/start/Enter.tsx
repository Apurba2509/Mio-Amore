/** Entering the other person's code, on the first page or later from Home. */
import * as Clipboard from 'expo-clipboard';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { session } from '@/data';
import { cleanCode, CODE_LENGTH } from '@/data/crypto';
import type { CodePreview } from '@/data/session';
import { feel } from '@/feel';
import { Shake } from '@/paper/forms';
import { Ink, Label, Stitched, usePaper } from '@/paper/kit';
import { sheet } from '@/paper/Over';
import { Portrait } from '@/paper/portrait';

import { CodeInput } from './Code';
import { sayTrouble } from './trouble';

export function EnterCode({ onFound, onWrong }: { onFound: (p: CodePreview) => void; onWrong?: () => void }) {
  const t = usePaper();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [no, setNo] = useState(0);
  const looking = useRef(false);
  const check = async (value: string) => {
    setTyped(value);
    if (value.length < CODE_LENGTH || looking.current) return;
    looking.current = true;
    setBusy(true);
    try {
      onFound(await session.readCode(value));
    } catch (e) {
      sayTrouble(e);
      setNo((n) => n + 1);
      setTyped('');
      onWrong?.();
    } finally {
      looking.current = false;
      setBusy(false);
    }
  };
  return (
    <>
      <Ink kind="h2">What is their code?</Ink>
      <Ink soft>Eight letters. They find it on the page under their harbour.</Ink>
      <Shake n={no}>
        <CodeInput value={typed} onChange={(v) => void check(v)} busy={busy} />
      </Shake>
      <Stitched
        title="Paste it"
        color={t.soft}
        style={s.middle}
        onPress={async () => {
          const found = cleanCode(lastWord(await Clipboard.getStringAsync().catch(() => '')));
          if (found.length === CODE_LENGTH) {
            feel.pop();
            void check(found);
          } else setNo((n) => n + 1);
        }}
      />
    </>
  );
}
/** Out of a whole message, the part that is the code. */
const lastWord = (message: string) => /([2-9A-HJ-NP-TV-Z]{4}[- ]?[2-9A-HJ-NP-TV-Z]{4})\W*$/i.exec(message.trim())?.[1] ?? message;

/** From Home: the same two questions on one sheet. */
function EnterSheet() {
  const t = usePaper();
  const [who, setWho] = useState<CodePreview>();
  const [busy, setBusy] = useState(false);
  const here = useRef(true);
  useEffect(() => () => {
    here.current = false;
  }, []);
  if (!who) {
    return (
      <View style={s.sheet}>
        <EnterCode onFound={setWho} />
      </View>
    );
  }
  return (
    <Animated.View entering={FadeIn.duration(260)} style={s.sheet}>
      <View style={s.face}>
        <Portrait cast={{ ...who.look, eyes: busy ? 'happy' : 'dot', mouth: 'w', blush: 1 }} size={148} />
      </View>
      <Ink kind="h1" center>
        {who.name ? `Is ${who.name} your person?` : 'Is this your person?'}
      </Ink>
      <Ink soft center>
        From now on this harbour belongs to the two of you. A place is only ever for two.
      </Ink>
      <Label
        title={busy ? 'Holding hands' : who.name ? `Yes, that is ${who.name}` : 'Yes'}
        style={s.main}
        onPress={async () => {
          if (busy) return;
          setBusy(true);
          try {
            await session.join(who); // Joined.tsx takes over from here
          } catch (e) {
            sayTrouble(e);
            if (here.current) setWho(undefined);
          } finally {
            if (here.current) setBusy(false);
          }
        }}
      />
      <Stitched title="No, wrong code" color={t.soft} onPress={() => setWho(undefined)} style={s.middle} />
    </Animated.View>
  );
}
export const openEnter = () => sheet.open(<EnterSheet />);

const s = StyleSheet.create({
  middle: { alignSelf: 'center' },
  sheet: { gap: 14, paddingBottom: 14 },
  face: { alignItems: 'center', marginVertical: -8 },
  main: { alignSelf: 'center', marginTop: 4 },
});
