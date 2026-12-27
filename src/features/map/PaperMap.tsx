/** The map on a phone. The browser has its own in PaperMap.web.tsx. */
import { Camera, type CameraRef, GeoJSONSource, Layer, Map, Marker } from '@maplibre/maplibre-react-native';
import { useImperativeHandle, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { paperMap } from './style';
import { boundsOf, lineOf, type PaperMapProps } from './types';

export function PaperMap({ ref, night, room, start, pins, line, loose, thread, shade, onMoved }: PaperMapProps) {
  const style = useMemo(() => paperMap(night), [night]);
  const camera = useRef<CameraRef>(null);
  const padding = { top: room.top, bottom: room.bottom, left: 56, right: 56 };
  const at = useRef(padding);
  at.current = padding;
  useImperativeHandle(ref, () => ({
    show: (places, ms = 900) => camera.current?.fitBounds(boundsOf(places), { padding: at.current, duration: ms, easing: 'ease' }),
  }), []);
  const first = useRef({ bounds: boundsOf(start), padding }).current;
  const data = useMemo(() => lineOf(line), [line]);
  return (
    <View style={StyleSheet.absoluteFill} onTouchMove={onMoved}>
      <Map style={StyleSheet.absoluteFill} mapStyle={style} logo={false} attribution={false} compass={false} touchPitch={false} androidView="texture">
        <Camera ref={camera} initialViewState={first} maxZoom={18.5} />
        <GeoJSONSource id="way" data={data}>
          <Layer id="way-shade" type="line" layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{ 'line-color': shade, 'line-width': 7, 'line-opacity': loose ? 0 : 0.22, 'line-translate': [0, 2] }} />
          <Layer id="way-thread" type="line" layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{ 'line-color': thread, 'line-width': loose ? 2.6 : 4.6, 'line-dasharray': loose ? [0.2, 2.6] : [2.4, 1.7] }} />
        </GeoJSONSource>
        {pins.map((p) => (
          <Marker key={p.id} id={p.id} lngLat={[p.at.lng, p.at.lat]} anchor="bottom">
            {p.what}
          </Marker>
        ))}
      </Map>
    </View>
  );
}
