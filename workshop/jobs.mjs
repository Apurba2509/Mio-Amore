// Everything the workshop can make, in batches: node workshop/jobs.mjs <batch> > jobs.json
// Sizes are in real pixels for a 3x phone screen.
const PX = 132; // harbour: pixels per unit
const harbour = (name, thing, uw, uh, o = {}) => ({ name, piece: 'village', w: Math.round(uw * PX), h: Math.round(uh * PX), half: uh / 2, x: 0, y: uh / 2 - 0.10, pitch: 0.10, yaw: 0, fov: 0.2, spp: 40, scale: 60, ...o, defs: { THING: thing, ...(o.defs ?? {}) } });
const v3 = (r, g, b) => `vec3(${[r, g, b].map((n) => n.toFixed(1)).join(', ')})`;
const house = (name, seed, [w, h], wall, trim, roof, cols, rows, yaw, more = {}) =>
  harbour(name, 1, w + 0.62, h + 0.72, { yaw, spp: 36, defs: { SEED: seed.toFixed(1), H_SIZE: `vec3(${w.toFixed(2)}, ${h.toFixed(2)}, 0.80)`, H_WALL: v3(...wall), H_TRIM: v3(...trim), H_ROOF: roof, H_COLS: cols, H_ROWS: rows, ...more } });

const OTTER = { piece: 'otter', w: 600, h: 620, half: 1.9, x: 0, y: 0.96, pitch: 0.3, fov: 0.28, scale: 24, spp: 44 };
// Photographed without the arms, so nothing is missing behind them when they move.
const BARE = { NOINNER: 1, NOOUTER: 1 };
const otter = (name, part, defs = {}, o = {}) => ({ name: `otter_${name}`, ...OTTER, part, k: [0, o.reach ?? 0, 0, 0], defs, ...o });
// Little windows of the face, in picture coordinates from the bottom left.
const EYES = [168, 292, 432, 452], MOUTH = [210, 212, 390, 312];

const batches = {
  redo: [],
  otter: [
    otter('body', 0, { NOINNER: 1 }), otter('head', 1, BARE),
    ...[0, 1, 2, 3, 4, 5].map((i) => otter(`arm${i}`, 2, {}, { reach: i / 5, spp: 36, crop: [300, 150, 600, 420] })),
    // The bow is cut off where the tuft of hair begins. Its loop was rounded by hand afterwards (the first 15 columns), so do that again after rendering it anew.
    otter('wear_bow', 3, { ...BARE, WEAR: 1 }, { crop: [330, 390, 560, 620] }), otter('wear_scarf', 3, { ...BARE, WEAR: 10 }, { crop: [80, 40, 520, 360] }),
  ],
  faces: [
    ...[['dot', 0, 0], ['happy', 1, 0], ['sleep', 2, 0], ['hearts', 3, 0], ['sparkle', 4, 0], ['teary', 5, 0], ['side', 6, 0], ['wink', 7, 0], ['swirl', 8, 0], ['flat', 9, 0], ['wide', 10, 0], ['teary_sad', 5, 1], ['wide_up', 10, 3], ['flat_angry', 9, 2], ['flat_sad', 9, 1], ['sleep_sad', 2, 1]].map(([n, e, b]) => otter(`eyes_${n}`, 1, { ...BARE, EYES: e, BROW: b }, { crop: EYES })),
    ...['w', 'smile', 'open', 'frown', 'wavy', 'o', 'tongue', 'kiss', 'pout', 'teeth'].map((n, i) => otter(`mouth_${n}`, 1, { ...BARE, MOUTH: i }, { crop: MOUTH })),
  ],
  wears: [['flower', 2], ['daisies', 3], ['sunhat', 4], ['beret', 5], ['sailor', 6], ['hearts', 7], ['specs', 8], ['headphones', 9], ['gelato', 11]].map(([n, w]) => otter(`wear_${n}`, 3, { ...BARE, WEAR: w }, { h: 720, half: 1.9 * (720 / 620), y: 0.96 + 0.306 })),
  // Close-ups for the app icon and the splash, two and a half times the size.
  icon: [
    otter('body', 0, { NOINNER: 1 }), otter('arm', 2), otter('head_dot', 1, BARE), otter('head_happy', 1, { ...BARE, EYES: 1, MOUTH: 1 }), otter('bow', 3, { ...BARE, WEAR: 1 }), otter('scarf', 3, { ...BARE, WEAR: 10 }),
  ].map((j) => ({ ...j, name: j.name.replace('otter_', 'icon_'), w: 1440, h: 1488, spp: 40, scale: 27 })),
  houses: [
    house('pink', 1, [1.08, 1.84], [236, 142, 142], [250, 244, 232], 0, 2, 3, 0.24, { H_EXTRA: 1 }),
    house('yellow', 4, [1.02, 1.56], [244, 196, 92], [64, 118, 98], 1, 2, 2, -0.20),
    house('blue', 2, [0.98, 1.50], [128, 174, 202], [250, 244, 232], 2, 2, 2, 0.30, { H_EXTRA: 2 }),
    house('peach', 7, [0.96, 1.92], [238, 164, 112], [150, 58, 54], 1, 2, 3, -0.26),
    house('sage', 5, [0.94, 1.40], [164, 188, 150], [250, 244, 232], 0, 2, 2, 0.16),
    house('bakery', 3, [1.18, 1.98], [216, 98, 80], [116, 40, 50], 0, 2, 2, 0.22, { H_SHOP: 1 }),
    house('white', 6, [1.12, 1.66], [246, 238, 224], [66, 118, 160], 2, 2, 2, -0.24, { H_SHOP: 1, H_SHOPC: v3(66, 118, 160) }),
    house('hill', 8, [0.90, 1.06], [246, 226, 186], [196, 98, 64], 1, 2, 1, -0.18),
    house('rose', 9, [0.94, 1.12], [240, 176, 172], [132, 52, 66], 0, 2, 1, 0.26),
    house('villa', 11, [1.02, 1.02], [172, 204, 218], [58, 100, 140], 0, 2, 1, -0.30),
  ],
  harbour: [
    harbour('lemon', 2, 0.95, 1.36), harbour('boat_red', 3, 1.36, 1.42, { y: 0.55, yaw: 0.16 }), harbour('boat_blue', 3, 1.36, 1.42, { y: 0.55, yaw: -0.22, defs: { HULL: v3(62, 108, 150), SEED: '2.0' } }),
    harbour('cart', 4, 1.36, 1.72, { yaw: 0.12 }), harbour('cat', 5, 0.62, 0.62, { spp: 60 }), harbour('lighthouse', 6, 0.80, 2.56), harbour('church', 7, 1.60, 2.74, { yaw: 0.16 }), harbour('parasol', 8, 1.36, 1.06, { yaw: -0.1 }),
    harbour('wheel', 9, 2.06, 2.06, { y: 1.1, pitch: 0, defs: { BIT: 1 } }), harbour('wheelstand', 9, 1.5, 1.36, { defs: { BIT: 2 } }),
    ...[['red', [214, 62, 78]], ['gold', [240, 182, 84]], ['blue', [92, 148, 184]], ['sage', [140, 168, 118]]].map(([n, c]) => harbour(`cabin_${n}`, 9, 0.40, 0.52, { y: 0.21, spp: 60, defs: { BIT: 3, CABIN: v3(...c) } })),
    harbour('balloon', 10, 1.16, 1.74), harbour('lamp', 11, 0.36, 1.36, { spp: 56 }), harbour('cypress', 12, 0.62, 1.72), harbour('pole', 19, 0.24, 1.50, { y: 0.62, spp: 56 }), harbour('ring', 20, 2.5, 1.5, { pitch: 0.3, y: 0.10, w: 420, h: 252, half: 0.75 }),
    harbour('moon', 16, 1.32, 1.32, { y: 0.6, spp: 60 }), harbour('sun', 17, 1.32, 1.32, { y: 0.6, spp: 60 }), ...[1, 2, 3].map((i) => harbour(`cloud${i}`, 15, 2.5, 1.02, { y: 0.34, spp: 60, defs: { SEED: `${i}.0` } })),
  ],
  keepsakes: [['kiss', 1, 0.10, 0.0], ['hug', 2, 0.12, 0.12], ['miss', 3, 0.26, 0.42], ['proud', 4, 0.10, -0.16], ['poke', 5, 0.10, 0.14], ['tuck', 6, 0.10, 0.10], ['letter', 7, 0.34, -0.24], ['bottle', 8, 0.24, 0.0], ['tins', 9, 0.30, 0.0], ['camera', 10, 0.22, -0.34], ['cup', 11, 0.30, 0.2], ['fountain', 12, 0.30, 0.3], ['heart', 13, 0.06, 0.10]].map(([n, t, pitch, yaw]) => ({ name: `keep_${n}`, piece: 'keepsakes', w: 330, h: 330, half: n === 'tuck' ? 1.30 : n === 'fountain' ? 1.24 : 1.16, x: n === 'tuck' ? 0.04 : 0, y: n === 'cup' ? 0.10 : n === 'tuck' ? 0.22 : n === 'poke' ? -0.12 : n === 'fountain' ? -0.03 : 0, pitch, yaw, fov: 0.24, spp: 56, scale: 30, defs: { THING: t } })),
  land: [harbour('hill_left', 13, 5.6, 2.3, { x: -1.55, y: 0.92, spp: 30, defs: { HILL: 1 } }), harbour('hill_right', 13, 5.6, 2.3, { x: 1.35, y: 0.92, spp: 30, defs: { HILL: 2 } }), harbour('hill_far', 13, 10.0, 1.9, { y: 0.78, spp: 26, defs: { HILL: 3 } }), harbour('quay', 14, 10.0, 0.60, { y: 0.24, spp: 36 })],
};
const pick = process.argv.slice(2);
const all = Object.entries(batches).filter(([n]) => n !== 'icon').flatMap(([, b]) => b);
console.log(JSON.stringify(pick.length ? pick.flatMap((b) => batches[b]) : all));
