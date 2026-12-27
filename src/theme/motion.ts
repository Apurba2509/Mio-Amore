import { Easing, LinearTransition, type WithSpringConfig, type WithTimingConfig } from 'react-native-reanimated';

/**
 * Everything in the app moves with one of these. A spring always says its mass: the library's
 * own default is 4, and whatever is tuned without knowing that swings like a garden gate.
 */
export const SPRING = {
  /** Buttons and chips: quick, a little squashy. */
  squish: { mass: 0.6, damping: 13, stiffness: 320 },
  /** Things arriving: one soft overshoot. */
  bouncy: { mass: 0.9, damping: 13, stiffness: 190 },
  /** Sheets and big surfaces: settles without wobble. */
  gentle: { mass: 1, damping: 24, stiffness: 220 },
  /** Floating things: slow, like water. */
  float: { mass: 1.4, damping: 16, stiffness: 60 },
} satisfies Record<string, WithSpringConfig>;

export const EASE = {
  out: { duration: 260, easing: Easing.out(Easing.cubic) },
  inOut: { duration: 320, easing: Easing.inOut(Easing.cubic) },
  slow: { duration: 620, easing: Easing.out(Easing.cubic) },
} satisfies Record<string, WithTimingConfig>;

/** For what has to make room for something else: `<Animated.View layout={GLIDE}>`. */
export const GLIDE = LinearTransition.duration(280).easing(Easing.out(Easing.cubic));

export const STAGGER = 55;
