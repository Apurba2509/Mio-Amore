/** Entering the other person's code, on the first page. */
import * as Clipboard from 'expo-clipboard';
import { useRef, useState } from 'react';
import { StyleSheet } from 'react-native';

import { session } from '@/data';
import { cleanCode, CODE_LENGTH } from '@/data/crypto';
import type { CodePreview } from '@/data/session';
import { feel } from '@/feel';
import { Shake } from '@/paper/forms';
import { Ink, Stitched, usePaper } from '@/paper/kit';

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
      <Ink soft>Eight letters. They find it on their first page, behind “Begin”.</Ink>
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

const s = StyleSheet.create({
  middle: { alignSelf: 'center' },
});
