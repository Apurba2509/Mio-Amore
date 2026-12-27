/**
 * One small addition to react-native-skia 2.14, for the Android emulator only,
 * run after every install (see "postinstall" in package.json).
 *
 * Handing a finished frame to the screen takes a promise that the graphics card
 * is really done with it. Real phones keep that promise. The emulator (seen on
 * an Intel Iris Xe) does not: as soon as two canvases animate at once, the
 * larger one is shown before it is painted, so the sea freezes or flickers
 * black. The frame itself is right, which was checked by reading it back just
 * before it was handed over. On an emulator we therefore wait for the card.
 * On a phone nothing changes.
 *
 * Without it the app still works, but nothing seen or filmed on the emulator
 * can be trusted. If the library changes, this script says so and does nothing.
 * To check it: npm run build:android with EXPO_PUBLIC_LAB=1, then open
 * mioamore://lab/flicker?sea=world&over=hearts
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const file = 'node_modules/@shopify/react-native-skia/android/cpp/rnskia-android/OpenGLWindowContext.cpp';
const mark = '// mio-amore: the emulator shows a frame before it is painted';
const include = '#include "OpenGLContext.h"\n';
const before = '  _directContext->flushAndSubmit();\n  _glSurface->present();\n}';
const after = `  _directContext->flushAndSubmit();
  ${mark}
  static const bool emulator = [] {
    auto name = reinterpret_cast<const char *>(glGetString(GL_RENDERER));
    return name != nullptr && strstr(name, "Emulator") != nullptr;
  }();
  if (emulator) {
    glFinish();
  }
  _glSurface->present();
}`;
/** An earlier version of this script changed something that did not need changing. */
const mistake = `  // mio-amore: this window first
  if (_glSurface != nullptr) {
    _glContext->makeCurrent(_glSurface.get());
  }
`;

if (existsSync(file)) {
  const found = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const text = found.replace(mistake, '');
  if (text.includes(mark)) console.log('react-native-skia: already prepared for the emulator');
  else if (text.includes(before) && text.includes(include)) {
    writeFileSync(file, text.replace(include, `${include}#include <cstring>\n`).replace(before, after));
    console.log('react-native-skia: prepared for the emulator');
  } else console.warn('react-native-skia has changed. Read scripts/patch-skia.mjs and check whether it is still needed.');
}
