/**
 * The beginning. It happens in the harbour itself: your otter floats next to a
 * swim ring that is kept for somebody. What you choose on the page changes in
 * the water, and when you enter a code, the ring turns into that person.
 */
import { StatusBar } from 'expo-status-bar';
import { type ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, type LayoutChangeEvent, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import Animated, { FadeInLeft, FadeInRight, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { AMORE, BRAND } from '@/config/brand';
import { session, setMe, useList, useMe, useSession } from '@/data';
import { type Look, type Pic, WEAR_NAMES } from '@/data/look';
import type { CodePreview } from '@/data/session';
import { openDemo } from '@/demo/seed';
import { BayView, type BayHandle } from '@/features/home/BayView';
import { skyGlow } from '@/features/home/Sky';
import { Opening, played } from '@/features/Opening';
import { choosePicture } from '@/features/you/Picture';
import { openAgain } from '@/features/you/sheets';
import { feel } from '@/feel';
import { enter } from '@/lib/enter';
import { Arrow } from '@/paper/Calendar';
import { Face, STUDIO } from '@/paper/Face';
import { Field, Shake } from '@/paper/forms';
import { Fibre, Ink, Keep, Label, rest, Stitched, usePaper } from '@/paper/kit';
import { slip } from '@/paper/Over';
import { warmPortraits } from '@/paper/portrait';
import { useSceneClock } from '@/scene/clock';
import { useDaylight } from '@/scene/daylight';
import type { Cast, EyesName, MouthName } from '@/scene/FeltOtter';
import { css } from '@/scene/light';
import { LIP } from '@/scene/Shoreline';
import { SPRING } from '@/theme';

import { CodeTag, shareCode } from './Code';
import { EnterCode } from './Enter';
import { EmailAndPassword, looksRight, Making } from './Login';
import { sayTrouble } from './trouble';
import { WoolBasket } from './Wool';

type Step = 'hello' | 'name' | 'dress' | 'keep' | 'code' | 'enter' | 'who' | 'back' | 'lost';

export function Start({ onIn }: { onIn: () => void }) {
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const t = usePaper();
  const { light } = useDaylight();
  const { code, local, needsLogin, status } = useSession();
  // Somebody who is here already, only with nobody next to them: before their person comes, or after a break-up.
  // They need no name and no wool any more, just somebody.
  const known = status === 'in';
  const me = useMe();
  const kept = useList('memory').length + useList('letter').length > 0;
  const sceneH = Math.round(Math.min(height * 0.58, width * 1.42));

  /* --------------------------------------------------------------- pages */
  const [steps, setSteps] = useState<Step[]>(['hello']);
  const [way, setWay] = useState<1 | -1>(1);
  const step = steps[steps.length - 1];
  // The old page leaves first, and only then the new one is built. Building takes a
  // moment, and both at once would lie readable over each other.
  const shown = useSharedValue(1);
  const turning = useRef(false);
  const turn = useCallback((to: 1 | -1, change: (l: Step[]) => Step[]) => {
    if (turning.current) return;
    turning.current = true;
    const next = () => {
      setWay(to);
      setSteps((l) => [...change(l)]);
    };
    shown.set(withTiming(0, { duration: 90 }, () => {
      'worklet';
      scheduleOnRN(next);
    }));
  }, [shown]);
  useLayoutEffect(() => {
    turning.current = false;
    // A few frames later, so that the old page has really gone.
    shown.set(withDelay(48, withTiming(1, { duration: 1 })));
  }, [shown, steps]);
  const leaf = useAnimatedStyle(() => ({ opacity: shown.get() }));
  const go = useCallback((s: Step) => {
    feel.paper();
    turn(1, (l) => [...l, s]);
  }, [turn]);
  const back = useCallback(() => {
    feel.tick();
    turn(-1, (l) => (l.length > 1 ? l.slice(0, -1) : l));
  }, [turn]);

  /* -------------------------------------------------------- what is filled in */
  const [name, setName] = useState('');
  const [look, setLook] = useState<Look>({ coat: 'cocoa', wear: 'none', dye: 'marina' });
  const [pic, setPic] = useState<Pic>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [preview, setPreview] = useState<CodePreview>();
  const withCode = useRef(false);
  const recovery = useRef<(code?: string) => void>(undefined);
  const [spare, setSpare] = useState('');

  const [busy, setBusy] = useState(false);
  const [part, setPart] = useState(0);
  const [no, setNo] = useState(0);
  const [sad, setSad] = useState(false);
  useEffect(() => {
    if (!sad) return;
    const f = setTimeout(() => setSad(false), 2600);
    return () => clearTimeout(f);
  }, [sad]);
  const missing = () => {
    feel.oops();
    setNo((n) => n + 1);
  };
  /** Does something that may take a moment or go wrong. */
  const attempt = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setPart(0);
    try {
      await work();
    } catch (e) {
      setSad(true);
      sayTrouble(e);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (steps.length < 2 || busy) return busy;
      back();
      return true;
    });
    return () => sub.remove();
  }, [back, busy, steps.length]);

  /* --------------------------------------------------------------- actions */
  const signUp = (skip: boolean, word = password) =>
    attempt(async () => {
      // Begun on this phone only, long ago. It gets an email and a password now, and everything comes along.
      if (known) await session.keep(email, word, setPart);
      else await session.signUp({ name, email, password: word, look, face: pic, here: skip }, setPart);
      feel.yay();
      if (session.state.local) return onIn();
      // There is an account now, so there is no way back to making one.
      turn(1, () => ['hello', withCode.current ? 'enter' : 'code']);
    });
  /** To a person: with my code, or with theirs. */
  const bring = (theirs: boolean) => {
    withCode.current = theirs;
    if (!known) return go('name');
    if (needsLogin) return openAgain();
    go(local ? 'keep' : theirs ? 'enter' : 'code');
  };
  /** The harbour with the pretend partner. Whoever has picked their wool already walks around in it. */
  const lookAround = async () => {
    feel.paper();
    const as = known ? { name: me.name, look: me.look, face: me.face } : name.trim() ? { name: name.trim(), look, face: pic } : undefined;
    await session.startDemo(openDemo);
    if (as) setMe(as);
    onIn();
  };
  // `word`: the password as it stands in the field, if Enter was pressed.
  const keepSafe = (word = password) => (looksRight(email, word) ? void signUp(false, word) : missing());
  const comeBack = (word = password) => (email.trim() && word ? void signIn(word) : missing());
  const signIn = (word: string) =>
    attempt(async () => {
      await session.signIn(email, word, setPart, () => new Promise<string | undefined>((ok) => {
        recovery.current = ok;
        go('lost');
      }));
      feel.yay();
      // Nobody next to me: then this page is where I am at home.
      if (session.state.couple) onIn();
      else turn(1, () => ['hello']);
    });
  const found = useCallback((p: CodePreview) => {
    setPreview(p);
    go('who');
  }, [go]);
  const wrong = useCallback(() => setSad(true), []);
  const join = () =>
    attempt(async () => {
      await session.join(preview!);
      // From here on, the paper that is yours takes over the screen (Joined.tsx).
    });
  useEffect(() => {
    if (step === 'code' && !code && session.hasCloud) void session.freshCode().catch(() => {});
  }, [code, step]);

  // The wardrobe is ready before its door opens.
  const { coat, dye } = look;
  useEffect(() => {
    if (step === 'name') void warmPortraits(WEAR_NAMES.map((wear) => ({ coat, wear, dye, eyes: 'dot', mouth: 'w', blush: 1 })), 68);
  }, [coat, dye, step]);

  /* ---------------------------------------------------------------- the bay */
  const bay = useRef<BayHandle>(null);
  const [painted, setPainted] = useState(false);
  const [opened, setOpened] = useState(played.start || played.home);
  const awake = useSharedValue(played.start || played.home);
  const onPainted = useCallback(() => setPainted(true), []);
  const onOpened = useCallback(() => {
    played.start = true;
    awake.set(true);
    setOpened(true);
  }, [awake]);
  useEffect(() => {
    const f = setTimeout(onPainted, 2600);
    return () => clearTimeout(f);
  }, [onPainted]);
  const time = useSceneClock(() => {
    'worklet';
    return !awake.get();
  });
  const face: [EyesName, MouthName] = sad ? ['flat_sad', 'frown'] : step === 'name' && name.trim() ? ['happy', 'smile'] : step === 'dress' ? ['happy', 'w'] : step === 'who' ? ['sparkle', 'smile'] : busy ? ['sleep', 'w'] : ['dot', 'w'];
  const [eyes, mouth] = face;
  // Whoever has picked their wool a moment ago wears that. Whoever comes back wears their own.
  const worn = known && !name.trim() ? me.look : look;
  const cast: Cast = useMemo(() => ({ ...worn, eyes, mouth, blush: step === 'who' ? 2 : 1 }), [eyes, mouth, step, worn]);
  const them: Cast | undefined = useMemo(() => (step === 'who' && preview ? { ...(preview.look ?? { coat: 'honey', wear: 'none', dye: 'cherry' }), eyes: busy ? 'happy' : 'dot', mouth: 'w', blush: 1 } : undefined), [busy, preview, step]);
  const dress = (l: Look) => {
    setLook(l);
    bay.current?.hop('me');
  };

  /* --------------------------------------------- the page makes room for itself */
  const [need, setNeed] = useState(0);
  const cut = Math.max(0, Math.min(sceneH * 0.52, need - (height - sceneH - LIP)));
  const rise = useDerivedValue(() => withSpring(cut, SPRING.gentle));
  const kb = useReanimatedKeyboardAnimation();
  const up = useAnimatedStyle(() => ({ transform: [{ translateY: -Math.min(rise.get() - kb.height.get(), sceneH - inset.top - 14) }] }));
  // The name stays in its place in the sky. When the houses come up to it, it goes,
  // and does not stop halfway.
  const crowded = useDerivedValue(() => withTiming(cut > 70 || kb.height.get() < -70 ? 1 : 0, { duration: 180 }));
  const words = useAnimatedStyle(() => ({ opacity: 1 - crowded.get(), transform: [{ translateY: Math.min(130, Math.max(0, rise.get() - kb.height.get())) }] }));

  const progress = <Making part={busy ? part : 0} width={Math.min(width, 560) - 44} />;
  const page = (): ReactNode => {
    switch (step) {
      case 'hello':
        return (
          <>
            <Ink kind="h1">Somebody has a seat next to you.</Ink>
            <Ink soft>{known ? `You are here as ${me.name}, and your account stays as it is. Bring your person with a code, or look around first.` : 'One person. One harbour that grows with every kiss, letter and photo you two share.'}</Ink>
            <Label title="Begin" onPress={() => bring(false)} style={s.main} />
            <View style={s.links}>
              <Stitched title="They gave me a code" onPress={() => bring(true)} />
              {known ? <Stitched title="My account" onPress={() => enter('/you')} /> : <Stitched title="I have been here before" onPress={() => (session.hasCloud ? go('back') : slip({ keep: 'letter', title: 'No server yet', body: 'This version keeps everything on this phone, so there is nothing to come back to yet.' }))} />}
              {known && kept ? <Stitched title="My album" onPress={() => enter('/mine')} /> : null}
              <Stitched title="Just look around" color={t.soft} onPress={() => void lookAround()} />
            </View>
          </>
        );
      case 'name':
        return (
          <>
            <Ink kind="h1">What does your person call you?</Ink>
            <Shake n={no}>
              <Field value={name} onChangeText={setName} placeholder="your name" focusAfter={380} maxLength={24} autoCapitalize="words" autoComplete="given-name" returnKeyType="next" onEnter={(x) => { setName(x); if (x.trim()) go('dress'); else missing(); }} accessibilityLabel="Your name" style={s.name} />
            </Shake>
            <Label title="That is me" onPress={() => (name.trim() ? go('dress') : missing())} style={s.main} />
          </>
        );
      case 'dress':
        return (
          <>
            <View style={s.title}>
              <Ink kind="h2" style={s.grow}>
                Pick your wool, {name.trim()}
              </Ink>
              <Pressable accessibilityRole="button" accessibilityLabel={pic ? 'A different photo of me' : 'Add a photo of me'} hitSlop={8} onPressIn={() => feel.tick()} onPress={() => void choosePicture(setPic)} style={({ pressed }) => [s.photo, pressed && s.dim]}>
                {pic ? (
                  <Face who={{ look, face: pic }} size={78} tilt={5} />
                ) : (
                  <View style={[s.empty, { backgroundColor: t.photo }, rest(t, 1)]}>
                    <View style={s.hole}>
                      <Keep name="camera" size={34} />
                    </View>
                    <Ink kind="tiny" color="#3A2422" center allowFontScaling={false}>
                      me too
                    </Ink>
                  </View>
                )}
              </Pressable>
            </View>
            <WoolBasket look={look} onChange={dress} />
            <Label title="Ready" onPress={() => (session.hasCloud ? go('keep') : void signUp(true))} style={s.main} />
          </>
        );
      case 'keep':
        return (
          <>
            <Ink kind="h2">Keep your place</Ink>
            <Ink soft>So nothing is lost when a phone is. What you two share is locked before it leaves your hands. Not even we can read it.</Ink>
            <EmailAndPassword email={email} password={password} onEmail={setEmail} onPassword={setPassword} onGo={keepSafe} fresh busy={busy} n={no} />
            {progress}
            <Label title={busy ? 'Making your key' : 'Keep it safe'} onPress={() => keepSafe()} style={s.main} />
            <Stitched title="Not now, just look around" color={t.soft} onPress={() => (busy ? undefined : void lookAround())} style={s.middle} />
          </>
        );
      case 'code':
        return (
          <>
            <Ink kind="h2">Now bring your person</Ink>
            <Ink soft>Whoever enters this code gets the seat next to you. You will both see it happen.</Ink>
            <CodeTag code={code} />
            <Label title="Send it to them" onPress={() => (code ? void shareCode(code) : missing())} style={s.main} />
            <View style={s.links}>
              <Stitched title="They gave me one" onPress={() => go('enter')} />
              <Stitched title="Just look around" color={t.soft} onPress={() => void lookAround()} />
            </View>
          </>
        );
      case 'enter':
        return (
          <>
            <EnterCode onFound={found} onWrong={wrong} />
            <Stitched title="I would rather give them mine" color={t.soft} onPress={() => go('code')} style={s.middle} />
          </>
        );
      case 'who':
        return (
          <>
            <Ink kind="h1">{preview?.name ? `Is ${preview.name} your person?` : 'Is this your person?'}</Ink>
            <Ink soft>From now on this harbour belongs to the two of you. A place is only ever for two.</Ink>
            <Label title={busy ? 'Holding hands' : preview?.name ? `Yes, that is ${preview.name}` : 'Yes'} onPress={() => void join()} style={s.main} />
            <Stitched title="No, wrong code" color={t.soft} onPress={back} style={s.middle} />
          </>
        );
      case 'back':
        return (
          <>
            <Ink kind="h2">Welcome home</Ink>
            <EmailAndPassword email={email} password={password} onEmail={setEmail} onPassword={setPassword} onGo={comeBack} busy={busy} n={no} />
            {progress}
            <Label title={busy ? 'Unlocking' : 'Open the door'} onPress={() => comeBack()} style={s.main} />
            <Stitched
              title="I forgot my password"
              color={t.soft}
              style={s.middle}
              onPress={() => (email.trim() ? void attempt(async () => {
                await session.forgot(email);
                slip({ keep: 'letter', title: 'Look in your email', body: 'There is a way in waiting for you.', ms: 5000 });
              }) : missing())}
            />
          </>
        );
      case 'lost':
        return (
          <>
            <Ink kind="h2">This phone does not have your key yet</Ink>
            <Ink soft>Your new password opens the door, but not the old things. Your recovery code does. Without it, your person can hand you everything the two of you share.</Ink>
            <Shake n={no}>
              <Field value={spare} onChangeText={setSpare} placeholder="recovery code" autoCapitalize="characters" autoCorrect={false} multiline accessibilityLabel="Recovery code" />
            </Shake>
            <Label title="Use it" onPress={() => (spare.trim() ? recovery.current?.(spare) : missing())} style={s.main} />
            <Stitched title="I do not have it" color={t.soft} onPress={() => recovery.current?.(undefined)} style={s.middle} />
          </>
        );
    }
  };

  const ink = css(light.ink);
  return (
    <View style={[s.fill, { backgroundColor: t.ground }]}>
      <StatusBar style={light.ink[0] > 0.6 ? 'light' : 'dark'} animated />
      <Animated.View style={up}>
        <View style={{ height: sceneH, zIndex: 1 }}>
          <BayView ref={bay} width={width} height={sceneH} level={13} time={time} me={cast} them={them} apart={busy ? 0 : 0.3} theyHold={false} onTapMe={() => bay.current?.hop('me')} onTapThem={() => bay.current?.hop('them')} onReady={onPainted} />
          <Animated.View style={[s.sky, { paddingTop: inset.top + Math.max(10, sceneH * 0.05) }, words]}>
            <Ink kind="logo" color={ink} style={skyGlow(light)}>
              {BRAND.name}
            </Ink>
            <Ink kind="h3" color={ink} style={skyGlow(light)}>
              {step === 'hello' ? 'A little place for two' : `${name.trim() || (known ? me.name : 'You')} and ${(step === 'who' && preview?.name) || AMORE}`}
            </Ink>
          </Animated.View>
        </View>
        <View style={[s.page, { backgroundColor: t.ground, minHeight: height }]}>
          <Fibre />
          <Animated.View style={leaf}>
          <Animated.View key={step + steps.length} entering={(way > 0 ? FadeInRight : FadeInLeft).duration(280)}>
            <View style={[s.in, { paddingBottom: inset.bottom + 20 }]} onLayout={(e: LayoutChangeEvent) => setNeed(e.nativeEvent.layout.height)}>
              {steps.length > 1 && !busy ? (
                <View style={s.back}>
                  <Arrow to={-1} onPress={back} label="Back" />
                </View>
              ) : null}
              {page()}
            </View>
          </Animated.View>
          </Animated.View>
        </View>
      </Animated.View>
      {opened ? null : <Opening width={width} height={height} to={sceneH + LIP} ready={painted} time={time} light={light} page={t} onOpen={noop} onDone={onOpened} />}
    </View>
  );
}
const noop = () => {};

const s = StyleSheet.create({
  fill: { flex: 1, overflow: 'hidden' },
  sky: { position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center', pointerEvents: 'none' },
  page: { zIndex: 2, marginTop: LIP },
  in: { paddingHorizontal: 22, paddingTop: 2, gap: 14, width: '100%', maxWidth: 560, alignSelf: 'center' },
  back: { marginLeft: -4, marginBottom: -8 },
  main: { alignSelf: 'center', marginTop: 4 },
  middle: { alignSelf: 'center' },
  title: { flexDirection: 'row' },
  grow: { flex: 1, paddingRight: 84 },
  // Beside the title and the arrow above it, so it needs no height of its own.
  photo: { position: 'absolute', right: 0, bottom: -4 },
  dim: { opacity: 0.6 },
  empty: { width: 62, paddingTop: 4, paddingHorizontal: 4, paddingBottom: 1, borderRadius: 2, transform: [{ rotate: '5deg' }] },
  hole: { height: 48, borderRadius: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: STUDIO },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 26, rowGap: 14, marginTop: 2 },
  name: { fontSize: 32, lineHeight: 46 },
});
