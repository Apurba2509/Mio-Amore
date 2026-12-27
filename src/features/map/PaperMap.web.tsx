/** The same map in a browser, for trying things out. */
import * as maplibre from 'maplibre-gl';
import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { paperMap } from './style';
import { boundsOf, lineOf, type PaperMapProps } from './types';

maplibre.setWorkerUrl('/map-worker.mjs');

const CSS = '.maplibregl-map{overflow:hidden;position:relative}.maplibregl-canvas{position:absolute;left:0;top:0}.maplibregl-marker{position:absolute;left:0;top:0}.maplibregl-canvas-container{width:100%;height:100%}';

export function PaperMap({ ref, night, room, start, pins, line, loose, thread, shade, onMoved }: PaperMapProps) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<maplibre.Map>(undefined);
  const marks = useRef(new Map<string, { m: maplibre.Marker; el: HTMLElement }>());
  const [, bump] = useState(0);
  const padding = { top: room.top, bottom: room.bottom, left: 56, right: 56 };
  const at = useRef(padding);
  at.current = padding;
  const now = useRef({ line, loose });
  now.current = { line, loose };
  useEffect(() => {
    if (!document.getElementById('mio-map')) document.head.append(Object.assign(document.createElement('style'), { id: 'mio-map', textContent: CSS }));
    // A mouse, a finger or the wheel, but not our own camera.
    const m = new maplibre.Map({ container: box.current!, style: paperMap(night) as never, bounds: boundsOf(start), fitBoundsOptions: { padding: at.current }, attributionControl: false, maxZoom: 18.5 });
    m.on('dragstart', () => moved.current?.());
    map.current = m;
    m.on('load', () => {
      m.addSource('way', { type: 'geojson', data: lineOf(now.current.line) });
      m.addLayer({ id: 'way-shade', type: 'line', source: 'way', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': shade, 'line-width': 7, 'line-opacity': now.current.loose ? 0 : 0.22, 'line-translate': [0, 2] } });
      m.addLayer({ id: 'way-thread', type: 'line', source: 'way', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': thread, 'line-width': now.current.loose ? 2.6 : 4.6, 'line-dasharray': now.current.loose ? [0.2, 2.6] : [2.4, 1.7] } });
    });
    const mine = marks.current;
    return () => {
      m.remove();
      mine.clear();
    };
    // Only when day turns into night.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [night]);
  const moved = useRef(onMoved);
  moved.current = onMoved;
  useImperativeHandle(ref, () => ({ show: (places, ms = 900) => void map.current?.fitBounds(boundsOf(places), { padding: at.current, duration: ms }) }), []);
  useEffect(() => {
    const m = map.current;
    const src = m?.getSource('way') as maplibre.GeoJSONSource | undefined;
    if (!m || !src) return;
    src.setData(lineOf(line));
    m.setPaintProperty('way-shade', 'line-opacity', loose ? 0 : 0.22);
    m.setPaintProperty('way-thread', 'line-width', loose ? 2.6 : 4.6);
    m.setPaintProperty('way-thread', 'line-dasharray', loose ? [0.2, 2.6] : [2.4, 1.7]);
  }, [line, loose]);
  useEffect(() => {
    let fresh = false;
    for (const p of pins) {
      let k = marks.current.get(p.id);
      if (!k && map.current) {
        const el = document.createElement('div');
        k = { el, m: new maplibre.Marker({ element: el, anchor: 'bottom' }).setLngLat([p.at.lng, p.at.lat]).addTo(map.current) };
        marks.current.set(p.id, k);
        fresh = true;
      }
      k?.m.setLngLat([p.at.lng, p.at.lat]);
    }
    if (fresh) bump((n) => n + 1);
  }, [pins]);
  return (
    <>
      <div ref={box} style={{ position: 'absolute', inset: 0 }} />
      {pins.map((p) => {
        const k = marks.current.get(p.id);
        return k ? createPortal(p.what, k.el, p.id) : null;
      })}
    </>
  );
}
