/** Touch and sound. One call does both, and both can be switched off. */
import { type AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { prefs } from '@/data/prefs';

const SOUNDS = {
  tap: require('#/assets/sfx/tap.wav'),
  pop: require('#/assets/sfx/pop.wav'),
  plop: require('#/assets/sfx/plop.wav'),
  send: require('#/assets/sfx/send.wav'),
  receive: require('#/assets/sfx/receive.wav'),
  kiss: require('#/assets/sfx/kiss.wav'),
  heartbeat: require('#/assets/sfx/heartbeat.wav'),
  paper: require('#/assets/sfx/paper.wav'),
  seal: require('#/assets/sfx/seal.wav'),
  yay: require('#/assets/sfx/yay.wav'),
  fanfare: require('#/assets/sfx/fanfare.wav'),
  oops: require('#/assets/sfx/oops.wav'),
  scoop: require('#/assets/sfx/scoop.wav'),
  sparkle: require('#/assets/sfx/sparkle.wav'),
  rocket: require('#/assets/sfx/rocket.wav'),
  boom: require('#/assets/sfx/boom.wav'),
  tock: require('#/assets/sfx/tock.wav'),
  drop: require('#/assets/sfx/drop.wav'),
  bat: require('#/assets/sfx/bat.wav'),
  splash: require('#/assets/sfx/splash.wav'),
} as const;

export type Sound = keyof typeof SOUNDS;
export type Touch = 'none' | 'tick' | 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'heartbeat';

const players = new Map<Sound, AudioPlayer>();
let ready = false;

function made(name: Sound) {
  const p = createAudioPlayer(SOUNDS[name]);
  players.set(name, p);
  return p;
}

/** Making a player takes a moment. The sounds of the first touches are made ahead, one by one. */
export function warmSounds(names: Sound[] = ['send', 'kiss', 'pop', 'plop', 'paper', 'heartbeat']) {
  if (!prefs.get().sounds) return;
  names.filter((n) => !players.has(n)).forEach((n, i) => setTimeout(() => {
    try {
      if (!players.has(n)) made(n);
    } catch {
      // It is tried again when it is needed.
    }
  }, i * 160));
}

export function play(name: Sound, volume = 0.5) {
  if (!prefs.get().sounds) return;
  try {
    if (!ready) {
      ready = true;
      // Never interrupts someone's music, and stays silent on silent mode.
      void setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
    }
    const p = players.get(name) ?? made(name);
    p.volume = volume;
    void p.seekTo(0);
    p.play();
  } catch {
    // Sound is a treat, never a reason to fail.
  }
}

const A = Haptics.AndroidHaptics;

export function buzz(kind: Touch = 'light') {
  if (kind === 'none' || !prefs.get().haptics || Platform.OS === 'web') return;
  const run = async () => {
    if (kind === 'heartbeat') {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      setTimeout(() => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}), 170);
      return;
    }
    if (kind === 'success') return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (kind === 'warning') return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    if (Platform.OS === 'android') {
      const map = { tick: A.Segment_Tick, light: A.Virtual_Key, medium: A.Context_Click, heavy: A.Long_Press };
      return Haptics.performAndroidHapticsAsync(map[kind]);
    }
    if (kind === 'tick') return Haptics.selectionAsync();
    const map = { light: Haptics.ImpactFeedbackStyle.Light, medium: Haptics.ImpactFeedbackStyle.Medium, heavy: Haptics.ImpactFeedbackStyle.Heavy };
    return Haptics.impactAsync(map[kind]);
  };
  run().catch(() => {});
}

export const feel = {
  tick: () => buzz('tick'),
  tap: () => buzz('light'),
  pop: () => {
    buzz('medium');
    play('pop', 0.35);
  },
  send: () => {
    buzz('light');
    play('send', 0.4);
  },
  receive: () => {
    buzz('light');
    play('receive', 0.45);
  },
  kiss: () => {
    buzz('medium');
    play('kiss', 0.6);
  },
  plop: () => {
    buzz('light');
    play('plop', 0.5);
  },
  paper: () => {
    buzz('light');
    play('paper', 0.5);
  },
  yay: () => {
    buzz('success');
    play('yay', 0.55);
  },
  fanfare: () => {
    buzz('success');
    play('fanfare', 0.6);
  },
  oops: () => {
    buzz('warning');
    play('oops', 0.4);
  },
  heartbeat: () => {
    buzz('heartbeat');
    play('heartbeat', 0.8);
  },
};
