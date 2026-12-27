/** The way to each other, worked out on the phone. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { type Street, streets } from '@/lib/mvt';
import { Net, tilesBetween, toPlace, toWorld } from '@/lib/ways';

const E = 4096;
const [TX, TY] = [8704, 5972];
/** A spot in the pretend town, in tile units from the corner of its first tile. */
const at = (x: number, y: number) => {
  const [lng, lat] = toPlace(TX * E + x, TY * E + y);
  return { lat, lng };
};
const st = (pts: number[], o: Partial<Street> = {}): Street => ({ kind: 'minor', oneway: 0, pts, ...o });
const town = (mode: 'foot' | 'car', tiles: Record<string, Street[]>) => {
  const net = new Net(mode);
  for (const [k, s] of Object.entries(tiles)) net.add(TX + Number(k.split(',')[0]), TY + Number(k.split(',')[1]), s);
  return net;
};

test('a real tile is read: streets with their kinds, all of them lines', () => {
  const { extent, streets: all } = streets(readFileSync('tests/fixtures/tile.pbf'));
  assert.equal(extent, 4096);
  assert.ok(all.length > 20);
  assert.ok(all.every((s) => s.kind && s.pts.length >= 4 && s.pts.length % 2 === 0));
  assert.ok(all.some((s) => ['minor', 'tertiary', 'secondary', 'primary', 'track', 'path'].includes(s.kind)));
});

test('places and map units turn into each other', () => {
  const p = { lat: 43.7731, lng: 11.256 };
  const [lng, lat] = toPlace(...toWorld(p));
  assert.ok(Math.abs(lat - p.lat) < 1e-9 && Math.abs(lng - p.lng) < 1e-9);
});

test('round the block, never through the houses', () => {
  const way = town('foot', { '0,0': [st([500, 500, 1500, 500]), st([1500, 500, 1500, 1500]), st([500, 1500, 1500, 1500]), st([500, 500, 500, 1500])] }).route(at(500, 500), at(1500, 1500))!;
  const side = 1000 * ((40_075_016.686 * Math.cos((43.77 * Math.PI) / 180)) / (2 ** 14 * E));
  assert.ok(Math.abs(way.meters - side * 2) < side * 0.03, `${way.meters} is not two sides of ${side}`);
  assert.ok(Math.abs(way.seconds - way.meters / 1.32) < 3);
});

test('a one-way street is kept by a car, and does not matter on foot', () => {
  const s = [st([500, 500, 3500, 500], { oneway: -1 }), st([500, 500, 500, 2500]), st([500, 2500, 3500, 2500]), st([3500, 2500, 3500, 500])];
  const [car, foot] = [town('car', { '0,0': s }).route(at(500, 500), at(3500, 500))!, town('foot', { '0,0': s }).route(at(500, 500), at(3500, 500))!];
  assert.ok(car.meters > foot.meters * 2, 'the car goes the long way round');
});

test('a street goes on in the next tile', () => {
  // The same street, cut by the map: each tile knows a little more than its own half.
  const way = town('foot', { '0,0': [st([3000, 2000, 4160, 2100])], '1,0': [st([-64, 2090, 1000, 2181])] }).route(at(3000, 2000), at(E + 1000, 2181));
  assert.ok(way, 'the two halves belong together');
  assert.ok(way.line.length >= 4);
});

test('streets that only cross on the map, with a bridge between them, do not meet', () => {
  assert.equal(town('foot', { '0,0': [st([500, 1000, 1500, 1000]), st([1000, 0, 1000, 700])] }).route(at(500, 1000), at(1000, 100)), undefined);
});

test('nobody walks on a motorway, and nobody drives on a path', () => {
  assert.equal(town('foot', { '0,0': [st([0, 0, 2000, 0], { kind: 'motorway' })] }).route(at(0, 0), at(2000, 0)), undefined);
  assert.equal(town('car', { '0,0': [st([0, 0, 2000, 0], { kind: 'path' })] }).route(at(0, 0), at(2000, 0)), undefined);
});

test('only the tiles along the way are asked for', () => {
  const near = tilesBetween({ lat: 43.7731, lng: 11.256 }, { lat: 43.7652, lng: 11.25 });
  assert.ok(near.length <= 9, `${near.length} tiles for one kilometre`);
  const far = tilesBetween({ lat: 22.5726, lng: 88.3639 }, { lat: 22.65, lng: 88.43 });
  assert.ok(far.length <= 30, `${far.length} tiles for eleven kilometres`);
});
