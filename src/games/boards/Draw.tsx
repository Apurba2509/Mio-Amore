/** One draws, the other sees it being drawn and guesses. */
import { useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { WORDS } from '@/content/games';
import type { Drawing } from '@/data/types';
import { DoodlePad, InkView } from '@/features/chat/Ink';
import { feel } from '@/feel';
import { Field, Shake } from '@/paper/forms';
import { Fibre, Ink, Label, Press, rest, Stitched, usePaper } from '@/paper/kit';

import { dice, sameWord } from '../rules';
import type { Playing } from '../useGame';

export interface Drawn {
  word?: string;
  ink?: Drawing;
  guess?: string;
  give?: 1;
}

export function DrawBoard({ p }: { p: Playing }) {
  const t = usePaper();
  const { width } = useWindowDimensions();
  const { game, moves, uid, them, play, end } = p;
  const [word, setWord] = useState<string>();
  const [guess, setGuess] = useState('');
  const [n, setN] = useState(0);
  const three = useMemo(() => {
    const r = dice(game?.d.setup.seed ?? 1);
    const pick = new Set<string>();
    while (pick.size < 3) pick.add(WORDS[Math.floor(r() * WORDS.length)]);
    return [...pick];
  }, [game?.d.setup.seed]);
  if (!game) return null;
  const drawer = game.d.setup.first === uid;
  const first = moves[0]?.d.v as Drawn | undefined;
  const guesses = moves.slice(1).map((m) => (m.d.v as Drawn).guess).filter((g): g is string => !!g);
  const over = game.d.over;

  if (!first) {
    if (!drawer) return <Ink soft center style={s.wait}>{them.name} is choosing a word and looking for the wool.</Ink>;
    if (!word) {
      return (
        <View style={s.words}>
          <Ink kind="h2" center>
            Which one can you draw?
          </Ink>
          {three.map((w, i) => (
            <Press key={w} label={w} tilt={(i - 1) * 1.4} onPress={() => { feel.paper(); setWord(w); }} style={[s.word, { backgroundColor: [t.butter, t.blush, t.sage][i].bg }, rest(t, 1)]}>
              <View style={s.under}>
                <Fibre card strength={0.8} />
              </View>
              <Ink kind="h2" color={[t.butter, t.blush, t.sage][i].ink}>
                {w}
              </Ink>
            </Press>
          ))}
        </View>
      );
    }
    return (
      <View>
        <Ink kind="label" faint center>
          {word}
        </Ink>
        <DoodlePad to={them.name} onDone={(ink) => { feel.send(); play({ word, ink } satisfies Drawn); }} />
      </View>
    );
  }
  const w = Math.min(width - 44, 380);
  const right = !!over && !!over.won;
  return (
    <View style={s.all}>
      <View style={[s.sheet, { backgroundColor: t.cream.bg }, rest(t, 2)]}>
        <View style={s.under}>
          <Fibre card strength={0.8} />
        </View>
        {first.ink ? <InkView ink={first.ink} width={w} auto={!over} /> : null}
      </View>
      {over ? (
        <Ink kind="h1" center>
          {right ? `“${first.word}”, of course` : `It was “${first.word}”`}
        </Ink>
      ) : drawer ? (
        <Ink soft center>
          {guesses.length ? `${them.name} thought of ${guesses.slice(-3).map((g) => `“${g}”`).join(', ')}.` : `${them.name} is looking at it from all sides.`}
        </Ink>
      ) : (
        <>
          <Ink kind="hand" center soft>
            {first.word!.replace(/[a-z]/gi, '_ ').trim()}
          </Ink>
          <Shake n={n}>
            <Field kind="h2" value={guess} onChangeText={setGuess} placeholder="it is a..." maxLength={30} autoCorrect={false} accessibilityLabel="Your guess" returnKeyType="send" onSubmitEditing={() => tryIt()} />
          </Shake>
          <View style={s.acts}>
            <Label title="That is it" onPress={() => tryIt()} />
            <Stitched title="Tell me" color={t.faint} onPress={() => { play({ give: 1 } satisfies Drawn); end({}); feel.paper(); }} />
          </View>
          {guesses.length ? <Ink kind="small" faint center>not {guesses.slice(-4).map((g) => `“${g}”`).join(', not ')}</Ink> : null}
        </>
      )}
    </View>
  );
  function tryIt() {
    if (!guess.trim() || !first?.word) return;
    play({ guess: guess.trim() } satisfies Drawn);
    if (sameWord(guess, first.word)) end({ won: uid });
    else {
      feel.oops();
      setN(n + 1);
    }
    setGuess('');
  }
}

const s = StyleSheet.create({
  wait: { paddingVertical: 60, paddingHorizontal: 30 },
  words: { gap: 18, paddingVertical: 20 },
  word: { alignSelf: 'center', paddingHorizontal: 34, paddingVertical: 14, borderRadius: 3 },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  all: { gap: 16 },
  sheet: { alignSelf: 'center', borderRadius: 3, overflow: 'hidden' },
  acts: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 28 },
});
