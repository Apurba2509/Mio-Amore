import { AlegreyaSans_500Medium } from '@expo-google-fonts/alegreya-sans/500Medium';
import { AlegreyaSans_700Bold } from '@expo-google-fonts/alegreya-sans/700Bold';
import { AlegreyaSans_800ExtraBold } from '@expo-google-fonts/alegreya-sans/800ExtraBold';
import { LaBelleAurore_400Regular } from '@expo-google-fonts/la-belle-aurore/400Regular';
import { Molle_400Regular_Italic } from '@expo-google-fonts/molle/400Regular_Italic';
import { YesevaOne_400Regular } from '@expo-google-fonts/yeseva-one/400Regular';
import type { TextStyle } from 'react-native';

export const FONTS = {
  Molle: Molle_400Regular_Italic,
  Yeseva: YesevaOne_400Regular,
  Sans: AlegreyaSans_500Medium,
  SansBold: AlegreyaSans_700Bold,
  SansBlack: AlegreyaSans_800ExtraBold,
  Aurore: LaBelleAurore_400Regular,
};

const t = (fontFamily: keyof typeof FONTS, fontSize: number, lineHeight: number, letterSpacing = 0): TextStyle => ({ fontFamily, fontSize, lineHeight, letterSpacing });

/**
 * Four voices, each with one job.
 * Molle signs things, like the sign over an Italian shop. Yeseva One announces:
 * it is named after the phrase "Yes, Eva", for a man and a woman in complete
 * agreement. Alegreya Sans explains. La Belle Aurore is only ever a person's
 * own handwriting.
 */
export const TYPE = {
  logo: t('Molle', 46, 62),
  hello: t('Molle', 30, 42),
  huge: t('Yeseva', 92, 96, -1),
  big: t('Yeseva', 42, 48, -0.4),
  h1: t('Yeseva', 29, 35, -0.2),
  h2: t('Yeseva', 22, 28),
  h3: t('Yeseva', 18, 23),
  button: t('Yeseva', 18.5, 24),
  body: t('Sans', 17, 24),
  bold: t('SansBlack', 17, 23),
  small: t('SansBold', 14.5, 19),
  label: t('SansBlack', 13.5, 18, 0.1),
  tiny: t('SansBlack', 12, 15, 0.15),
  hand: t('Aurore', 23, 31),
  handSmall: t('Aurore', 19, 25),
  handBig: t('Aurore', 30, 40),
} as const;

export type TypeKind = keyof typeof TYPE;
