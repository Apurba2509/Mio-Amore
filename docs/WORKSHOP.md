# The workshop: how the pictures are made

Nothing here is stock art and nothing comes from an image generator. The otters,
the village and the keepsakes are sculpted in code and photographed by our own
small renderer, which runs in a private Chrome window nobody sees.

```
workshop/jobs.mjs     what to photograph, at which size and angle
workshop/pieces/*.glsl  the sculptures: otter, village, keepsakes
workshop/lib.glsl     shapes, wool, wood, stone
workshop/light.glsl   the four lamps
workshop/run.mjs      starts Chrome and saves the photographs to .sprites/
workshop/render.js    draws each job in tiles, many samples deep
workshop/pack.mjs     trims them into assets/world and assets/keep, writes src/scene/sprites.ts
workshop/icons.ts     app icon, splash, notification mark
```

Needs Google Chrome (or Edge) and a graphics card. `.sprites/` is not in git.

```
npm run workshop      # everything: photograph, then pack (several minutes)
```

One group at a time:

```
node workshop/jobs.mjs faces > .sprites/some.json
node workshop/run.mjs .sprites/some.json .sprites
node workshop/jobs.mjs > .sprites/jobs.json
node workshop/pack.mjs
```

Groups: `otter`, `faces`, `wears`, `houses`, `harbour`, `keepsakes`, `land`, and
`icon` for the large close-ups:

```
node workshop/jobs.mjs icon > .sprites/icon/jobs.json
node workshop/run.mjs .sprites/icon/jobs.json .sprites/icon
npm run icons
```

## A photograph is three pictures

Side by side in one file: how much light arrives from each lamp, the colour (or
for wool, which dye goes where), and shine plus glow. The app puts them together
with the lamps of the hour.

## Adding an outfit

1. Sculpt it in `pieces/otter.glsl` under a new `WEAR` number.
2. Add it to `wears` in `jobs.mjs` and to `WEAR_NAMES` in `src/data/look.ts`.
3. Photograph, pack, and look at `/lab/wears`.

## Adding something to the village

Sculpt it in `pieces/village.glsl`, add the job, then place it in
`src/scene/harbour.ts` with a name, one line of text and the number of shared
moments that brings it. The order there is the order in which things arrive.

## Sounds and paper

`npm run sfx` synthesises the 17 sounds, `npm run paper` the paper textures.
