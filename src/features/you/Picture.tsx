/** Your picture: a photo of you, moved until it fits the passport. Or your otter, who stays in the harbour either way. */
import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Ellipse } from 'react-native-svg';

import { meNow, setMe, useMe } from '@/data';
import type { Pic } from '@/data/look';
import { choosePhotos, takePhoto } from '@/features/photos';
import { feel } from '@/feel';
import { cover, cut, slack } from '@/lib/crop';
import { STUDIO, TALL } from '@/paper/Face';
import { Fibre, Ink, Label, rest, Stitched, usePaper } from '@/paper/kit';
import { sheet, slip } from '@/paper/Over';
import { Portrait } from '@/paper/portrait';
import { Roll } from '@/paper/Roll';

type Chosen = { uri: string; width: number; height: number };
interface Ready {
  uri: string;
  w: number;
  h: number;
}

/** How close one can get. */
const NEAR = 5;
/** Both copies together have to fit into one sealed page. */
const HEAVY = 90_000;

/** Upright, not larger than needed, and without what the camera wrote into it. */
async function unpack(p: Chosen): Promise<Ready> {
  const r = await (await ImageManipulator.manipulate(p.uri).resize({ width: Math.round(p.width * Math.min(1, 1500 / Math.max(p.width, p.height))) }).renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.92 });
  return { uri: r.uri, w: r.width, h: r.height };
}

async function develop(photo: Ready, part: ReturnType<typeof cut>): Promise<Pic> {
  const rect = { originX: Math.floor(part.x * photo.w), originY: Math.floor(part.y * photo.h), width: Math.max(1, Math.floor(part.w * photo.w)), height: Math.max(1, Math.floor(part.h * photo.h)) };
  const print = async (width: number) => {
    const small = await ImageManipulator.manipulate(photo.uri).crop(rect).resize({ width: Math.min(width, rect.width) }).renderAsync();
    let out = '';
    for (const compress of [0.78, 0.6, 0.4]) {
      out = `data:image/jpeg;base64,${(await small.saveAsync({ format: SaveFormat.JPEG, compress, base64: true })).base64 ?? ''}`;
      if (out.length < HEAVY) break;
    }
    return out;
  };
  return { big: await print(384), small: await print(256) };
}

function FitSheet({ photo, onDone }: { photo: Chosen; onDone: (p: Pic) => void }) {
  const t = usePaper();
  const { width } = useWindowDimensions();
  const frame = useMemo(() => {
    const w = Math.round(Math.min(252, width * 0.62));
    return { w, h: Math.round(w * TALL) };
  }, [width]);
  const [ready, setReady] = useState<Ready>();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let on = true;
    unpack(photo).then((r) => on && setReady(r), () => {
      if (!on) return;
      sheet.close();
      slip({ keep: 'camera', title: 'This photo does not open', body: 'Try another one.' });
    });
    return () => {
      on = false;
    };
  }, [photo]);

  const full = useMemo(() => cover(ready ?? { w: photo.width, h: photo.height }, frame), [frame, photo, ready]);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const zoom = useSharedValue(1);
  const start = useSharedValue(1);
  const guide = useSharedValue(1);
  // Worked out here: the finger's own thread cannot call ordinary functions.
  const [W, H, fw, fh] = [full.w, full.h, frame.w, frame.h];
  const pan = usePanGesture({
    minDistance: 0,
    averageTouches: true,
    onBegin: () => {
      'worklet';
      guide.set(withTiming(1, { duration: 140 }));
    },
    onUpdate: (e) => {
      'worklet';
      const mx = Math.max(0, (W * zoom.get() - fw) / 2);
      const my = Math.max(0, (H * zoom.get() - fh) / 2);
      // Past its edge it follows more slowly, like something held by a thread.
      x.set(x.get() + e.changeX * (Math.abs(x.get() + e.changeX) > mx ? 0.25 : 1));
      y.set(y.get() + e.changeY * (Math.abs(y.get() + e.changeY) > my ? 0.25 : 1));
    },
    onFinalize: () => {
      'worklet';
      const mx = Math.max(0, (W * zoom.get() - fw) / 2);
      const my = Math.max(0, (H * zoom.get() - fh) / 2);
      if (Math.abs(x.get()) > mx) x.set(withTiming(Math.sign(x.get()) * mx, { duration: 200 }));
      if (Math.abs(y.get()) > my) y.set(withTiming(Math.sign(y.get()) * my, { duration: 200 }));
      guide.set(withDelay(500, withTiming(0, { duration: 300 })));
    },
  });
  const pinch = usePinchGesture({
    onBegin: () => {
      'worklet';
      start.set(zoom.get());
    },
    onUpdate: (e) => {
      'worklet';
      const z = Math.min(NEAR, Math.max(1, start.get() * e.scale));
      const k = z / zoom.get();
      x.set(x.get() * k);
      y.set(y.get() * k);
      zoom.set(z);
    },
  });
  const gesture = useSimultaneousGestures(pan, pinch);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: zoom.get() }] }));
  const oval = useAnimatedStyle(() => ({ opacity: guide.get() * 0.9 }));

  /** For one thumb, and for everybody who cannot pinch. */
  const step = (k: number) => {
    const z = Math.min(NEAR, Math.max(1, zoom.get() * k));
    const most = slack(full, frame, z);
    const go = z / zoom.get();
    const hold = (v: number, m: number) => Math.min(m, Math.max(-m, v * go));
    feel.tick();
    zoom.set(withTiming(z, { duration: 220 }));
    x.set(withTiming(hold(x.get(), most.x), { duration: 220 }));
    y.set(withTiming(hold(y.get(), most.y), { duration: 220 }));
  };
  const done = async () => {
    if (!ready || busy) return;
    setBusy(true);
    try {
      const pic = await develop(ready, cut(ready, frame, zoom.get(), x.get(), y.get()));
      feel.yay();
      sheet.close();
      onDone(pic);
    } catch {
      setBusy(false);
      feel.oops();
      slip({ keep: 'camera', title: 'That did not work', body: 'Try once more.' });
    }
  };

  return (
    <View style={s.all}>
      <Ink kind="h1" center>
        Slide it until it fits
      </Ink>
      <GestureDetector gesture={gesture}>
        <View style={[s.frame, { width: fw + 14, height: fh + 14, backgroundColor: t.photo }, rest(t, 3)]} accessible accessibilityLabel="Your photo in the passport frame" accessibilityHint="Drag it, or pinch to come closer" collapsable={false}>
          <View style={[s.hole, { backgroundColor: t.cream.bg }]}>
            <Fibre card strength={0.7} />
            {ready ? (
              <Animated.View style={[{ position: 'absolute', left: (fw - W) / 2, top: (fh - H) / 2, width: W, height: H }, moved]}>
                <Image source={{ uri: ready.uri }} style={StyleSheet.absoluteFill} contentFit="fill" transition={220} />
              </Animated.View>
            ) : null}
            <Animated.View style={[StyleSheet.absoluteFill, s.quiet, oval]}>
              <Svg width={fw} height={fh}>
                <Ellipse cx={fw / 2} cy={fh * 0.45} rx={fw * 0.3} ry={fh * 0.32} fill="none" stroke="#FFFDF6" strokeWidth={2.4} strokeDasharray="8 6" strokeLinecap="round" />
              </Svg>
            </Animated.View>
          </View>
        </View>
      </GestureDetector>
      <View style={s.steps}>
        <Stitched title="Closer" color={t.soft} onPress={() => step(1.3)} />
        <Stitched title="Further away" color={t.soft} onPress={() => step(1 / 1.3)} />
      </View>
      <Label title={busy ? 'One moment' : 'That is me'} onPress={() => void done()} style={s.main} />
      <Stitched title="Another photo" color={t.soft} onPress={() => void choosePicture(onDone)} style={s.main} />
    </View>
  );
}

/** Pick or take a photo, fit it, and hand it over. */
export async function choosePicture(onDone: (p: Pic) => void, camera = false) {
  const got = camera ? await takePhoto() : await choosePhotos(1).catch(() => []);
  if (!got) return slip({ keep: 'camera', title: 'The camera is locked', body: 'You can allow it in the phone’s settings.' });
  if (got[0]) sheet.open(<FitSheet photo={got[0]} onDone={onDone} />);
}

const wear = (p: Pic) => {
  // Whoever shows their photo on the square goes on doing so with the next one.
  setMe({ face: { ...p, ...(meNow().face?.out ? { out: true } : {}) } });
  slip({ keep: 'camera', title: 'That is you', body: 'Your person sees it from now on.' });
};

function PictureSheet({ onDress }: { onDress: () => void }) {
  const t = usePaper();
  const me = useMe();
  const { width } = useWindowDimensions();
  const w = Math.round(Math.min(190, width * 0.46));
  return (
    <Roll>
      <Ink kind="h1">Your picture</Ink>
      <Ink soft>{me.face ? 'Your person sees this photo in the chat, on the map and in the album. In the harbour you stay your otter.' : 'Your otter, or a photo of you. In the harbour you stay your otter either way.'}</Ink>
      <View style={[s.frame, s.main, { width: w + 12, height: Math.round(w * TALL) + 12, backgroundColor: t.photo, transform: [{ rotate: '-1.6deg' }] }, rest(t, 2)]}>
        <View style={[s.hole, { backgroundColor: STUDIO }]}>
          {me.face ? <Image source={{ uri: me.face.big }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} /> : <View style={s.otter}><Portrait cast={{ ...me.look, eyes: 'dot', mouth: 'w', blush: 1 }} size={w * 1.08} /></View>}
        </View>
      </View>
      <Label title={me.face ? 'Another photo' : 'Choose a photo'} onPress={() => void choosePicture(wear)} style={s.main} />
      <View style={s.links}>
        <Stitched title="Take one now" onPress={() => void choosePicture(wear, true)} />
        <Stitched title="Dress my otter" onPress={onDress} />
        {me.face ? (
          <Stitched
            title="Back to my otter"
            color={t.soft}
            onPress={() => {
              setMe({ face: undefined });
              feel.paper();
              sheet.close();
            }}
          />
        ) : null}
      </View>
    </Roll>
  );
}
export const openPicture = (onDress: () => void) => sheet.open(<PictureSheet onDress={onDress} />);

const s = StyleSheet.create({
  all: { alignItems: 'center', gap: 16, paddingBottom: 6 },
  frame: { padding: 7, borderRadius: 3, marginVertical: 5 },
  hole: { flex: 1, overflow: 'hidden', borderRadius: 1 },
  quiet: { pointerEvents: 'none' },
  otter: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'flex-end' },
  steps: { flexDirection: 'row', gap: 30 },
  main: { alignSelf: 'center' },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 26, rowGap: 14 },
});
