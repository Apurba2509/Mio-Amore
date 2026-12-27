/**
 * Our own map: the streets of the world on our paper, in the colours of the
 * houses, with the railway sewn on. The data are vector tiles by OpenFreeMap
 * (© OpenMapTiles © OpenStreetMap contributors); only the drawing is ours.
 */
import type { StyleSpecification } from '@maplibre/maplibre-gl-style-spec';

export const SOURCE = 'https://tiles.openfreemap.org/planet';
export const CREDIT = 'OpenFreeMap © OpenMapTiles. Data from OpenStreetMap';

/** The colours of a map on cotton paper, by day and by night. */
export const INK = {
  day: { paper: '#F4E9DA', land: '#EFE2CF', wood: '#CFD8B4', park: '#D6DDBC', water: '#A9CAD3', wave: '#8FB4C1', house: '#EAD5BF', wall: '#DDBFA4', street: '#FFFBF2', edge: '#E0C9AE', main: '#F6DFA6', mainEdge: '#D9B565', big: '#EFB79C', bigEdge: '#C98464', path: '#C79C76', rail: '#B5808A', border: '#C9A9A0', text: '#5B3B36', soft: '#94766B', halo: '#F7EEE2', sea: '#2E6377' },
  night: { paper: '#241A1B', land: '#2A1F20', wood: '#2C3527', park: '#2F3929', water: '#1D3A46', wave: '#2C5262', house: '#33272A', wall: '#453438', street: '#4A3A3B', edge: '#2A1F20', main: '#6B5128', mainEdge: '#33261A', big: '#7C4638', bigEdge: '#38211D', path: '#6E5547', rail: '#7B4B57', border: '#6A5050', text: '#F0DDC6', soft: '#BBA08C', halo: '#211718', sea: '#9CC6D4' },
};

export function paperMap(night: boolean): StyleSpecification {
  const c = INK[night ? 'night' : 'day'];
  const src = { source: 'm' } as const;
  const wide = (z10: number, z14: number, z18: number) => ['interpolate', ['exponential', 1.5], ['zoom'], 6, z10 * 0.3, 10, z10, 14, z14, 18, z18] as never;
  const road = (id: string, classes: string[], from: number, line: string, edge: string, w: [number, number, number]) => [
    { id: `${id}-edge`, type: 'line', ...src, 'source-layer': 'transportation', minzoom: from, filter: ['all', ['in', ['get', 'class'], ['literal', classes]], ['!=', ['get', 'brunnel'], 'tunnel']], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': edge, 'line-width': wide(w[0] + 0.8, w[1] + 1.8, w[2] + 3.4) } },
    { id, type: 'line', ...src, 'source-layer': 'transportation', minzoom: from, filter: ['in', ['get', 'class'], ['literal', classes]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': line, 'line-width': wide(...w), 'line-opacity': ['case', ['==', ['get', 'brunnel'], 'tunnel'], 0.45, 1] } },
  ];
  const name = ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']] as never;
  const label = (id: string, layer: string, filter: unknown, size: unknown, o: { font?: string; color?: string; min?: number; max?: number; space?: number; upper?: boolean; line?: boolean } = {}) => ({
    id, type: 'symbol', ...src, 'source-layer': layer, ...(o.min ? { minzoom: o.min } : {}), ...(o.max ? { maxzoom: o.max } : {}), ...(filter ? { filter } : {}),
    layout: { 'text-field': name, 'text-font': [o.font ?? 'Noto Sans Regular'], 'text-size': size, 'text-letter-spacing': o.space ?? 0.01, 'text-max-width': 8, ...(o.upper ? { 'text-transform': 'uppercase' } : {}), ...(o.line ? { 'symbol-placement': 'line', 'text-rotation-alignment': 'map' } : {}) },
    paint: { 'text-color': o.color ?? c.text, 'text-halo-color': c.halo, 'text-halo-width': 1.5, 'text-halo-blur': 0.4 },
  });
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: { m: { type: 'vector', url: SOURCE } },
    layers: [
      { id: 'paper', type: 'background', paint: { 'background-color': c.paper } },
      { id: 'town', type: 'fill', ...src, 'source-layer': 'landuse', filter: ['in', ['get', 'class'], ['literal', ['residential', 'suburb', 'neighbourhood', 'commercial', 'industrial']]], paint: { 'fill-color': c.land } },
      { id: 'wood', type: 'fill', ...src, 'source-layer': 'landcover', filter: ['in', ['get', 'class'], ['literal', ['wood', 'grass', 'wetland']]], paint: { 'fill-color': c.wood, 'fill-opacity': 0.75 } },
      { id: 'park', type: 'fill', ...src, 'source-layer': 'park', paint: { 'fill-color': c.park, 'fill-opacity': 0.8 } },
      { id: 'water', type: 'fill', ...src, 'source-layer': 'water', filter: ['!=', ['get', 'brunnel'], 'tunnel'], paint: { 'fill-color': c.water, 'fill-outline-color': c.wave } },
      { id: 'stream', type: 'line', ...src, 'source-layer': 'waterway', paint: { 'line-color': c.water, 'line-width': wide(0.8, 2, 7) } },
      { id: 'house', type: 'fill', ...src, 'source-layer': 'building', minzoom: 13.5, paint: { 'fill-color': c.house, 'fill-outline-color': c.wall, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13.5, 0, 14.5, 1] } },
      // Footpaths are a running stitch.
      { id: 'path', type: 'line', ...src, 'source-layer': 'transportation', minzoom: 13, filter: ['in', ['get', 'class'], ['literal', ['path', 'track']]], layout: { 'line-cap': 'round' }, paint: { 'line-color': c.path, 'line-width': wide(0.5, 1.1, 3), 'line-dasharray': [2.2, 2] } },
      ...road('small', ['minor', 'service'], 12, c.street, c.edge, [0.5, 2.6, 15]),
      ...road('street', ['secondary', 'tertiary'], 9, c.street, c.edge, [1, 4.4, 22]),
      ...road('main', ['primary', 'trunk'], 6, c.main, c.mainEdge, [1.6, 5.2, 25]),
      ...road('big', ['motorway'], 5, c.big, c.bigEdge, [2, 5.6, 26]),
      // The railway is sewn on with thread.
      { id: 'rail', type: 'line', ...src, 'source-layer': 'transportation', minzoom: 10, filter: ['==', ['get', 'class'], 'rail'], paint: { 'line-color': c.rail, 'line-width': wide(0.7, 1.7, 4), 'line-dasharray': [3.4, 2] } },
      { id: 'border', type: 'line', ...src, 'source-layer': 'boundary', filter: ['all', ['<=', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': c.border, 'line-width': 1.1, 'line-dasharray': [4, 3] } },
      label('street-name', 'transportation_name', ['in', ['get', 'class'], ['literal', ['primary', 'secondary', 'tertiary', 'minor', 'trunk']]], ['interpolate', ['linear'], ['zoom'], 13, 10.5, 18, 15], { min: 13.4, line: true, color: c.soft }),
      label('water-name', 'water_name', ['==', ['geometry-type'], 'Point'], 13, { font: 'Noto Sans Italic', color: c.sea, space: 0.06 }),
      label('spot', 'poi', ['all', ['<=', ['get', 'rank'], 12], ['in', ['get', 'class'], ['literal', ['park', 'railway', 'museum', 'attraction', 'castle', 'cafe', 'ice_cream', 'cinema', 'theatre', 'zoo', 'garden']]]], 11.5, { min: 15, color: c.soft }),
      label('quarter', 'place', ['in', ['get', 'class'], ['literal', ['suburb', 'neighbourhood', 'quarter', 'hamlet']]], ['interpolate', ['linear'], ['zoom'], 11, 10.5, 15, 14], { min: 11, max: 16, upper: true, space: 0.1, color: c.soft }),
      label('town-name', 'place', ['in', ['get', 'class'], ['literal', ['town', 'village']]], ['interpolate', ['linear'], ['zoom'], 8, 11, 14, 18], { min: 8, max: 15 }),
      label('city', 'place', ['==', ['get', 'class'], 'city'], ['interpolate', ['linear'], ['zoom'], 4, 11.5, 12, 24], { min: 4, max: 14, font: 'Noto Sans Bold' }),
      label('country', 'place', ['==', ['get', 'class'], 'country'], ['interpolate', ['linear'], ['zoom'], 1, 10, 6, 18], { max: 7, upper: true, space: 0.14, color: c.soft }),
    ] as StyleSpecification['layers'],
  };
}
