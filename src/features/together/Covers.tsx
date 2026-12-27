/** What lies on the shelf: a small drawing for every game. */
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import type { GameId } from '@/content/games';

const [R, B, Y, G_, P, C] = ['#C62A44', '#3F78A0', '#F0C258', '#6E9468', '#EFA3A0', '#FFFBF2'];
export function Cover({ id, size }: { id: GameId | 'touch'; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {id === 'quilt' ? (
        <G>
          {[[0, 0, R], [1, 0, C], [2, 0, B], [0, 1, Y], [1, 1, P], [2, 1, C], [0, 2, C], [1, 2, G_], [2, 2, R]].map(([x, y, c], i) => <Rect key={i} x={14 + Number(x) * 24} y={14 + Number(y) * 24} width={23} height={23} rx={2} fill={String(c)} transform={`rotate(${(i % 3) - 1} 50 50)`} />)}
          <Path d="M14 38H86M14 62H86M38 14V86M62 14V86" stroke="#FFF6E6" strokeWidth={2.4} strokeDasharray="5 3.6" strokeLinecap="round" />
          <Path d="M70 78C80 70 88 74 92 64" stroke={R} strokeWidth={2} fill="none" />
          <Path d="M92 64L84 86" stroke="#8A8A92" strokeWidth={2.6} strokeLinecap="round" />
        </G>
      ) : null}
      {id === 'four' ? (
        <G>
          {[0, 1, 2, 3].map((x) => <Rect key={x} x={12 + x * 19.6} y={10} width={17} height={78} rx={8} fill="#FFFFFF" fillOpacity={0.35} stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={1.6} />)}
          {[[0, 0, R], [0, 1, B], [1, 0, B], [1, 1, R], [2, 0, B], [2, 1, B], [2, 2, R], [3, 0, R], [3, 1, B], [3, 2, B], [3, 3, R]].map(([x, y, c], i) => <Circle key={i} cx={20.5 + Number(x) * 19.6} cy={78 - Number(y) * 17} r={7.6} fill={String(c)} stroke={String(c)} strokeWidth={3} strokeDasharray="1.6 2" />)}
        </G>
      ) : null}
      {id === 'draw' ? (
        <G>
          <Path d="M14 18L80 12L86 78L20 84Z" fill={C} stroke="#D9C6AC" strokeWidth={1.4} />
          <Path d="M50 62C36 50 30 42 34 34C38 27 47 29 50 37C53 28 63 26 66 33C69 41 63 50 50 62Z" fill="none" stroke={R} strokeWidth={5} strokeLinecap="round" />
          <Path d="M50 62C36 50 30 42 34 34C38 27 47 29 50 37C53 28 63 26 66 33C69 41 63 50 50 62Z" fill="none" stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={1.6} strokeDasharray="3 5" />
          <Path d="M68 88L90 56L97 61L75 92L66 95Z" fill={B} />
        </G>
      ) : null}
      {id === 'pairs' ? (
        <G>
          <G transform="rotate(-10 38 52)">
            <Rect x={14} y={20} width={42} height={58} rx={4} fill="#8E2036" />
            <Rect x={18} y={24} width={34} height={50} rx={3} fill="none" stroke="#E8B9A8" strokeWidth={1.4} />
            <Path d="M35 58C27 51 24 47 26 42C28 38 33 39 35 43C37 39 42 38 44 42C46 47 43 51 35 58Z" fill="#E8B9A8" />
          </G>
          <G transform="rotate(9 64 54)">
            <Rect x={44} y={22} width={42} height={58} rx={4} fill={Y} />
            <Circle cx={65} cy={50} r={14} fill="#9A5B36" />
            <Path d="M56 50C56 43 61 42 65 45C69 42 74 43 74 50C74 58 69 61 65 61S56 58 56 50Z" fill="#F4DFC4" />
            <Path d="M58.6 49C59.6 47.4 61 47.4 62 49M68 49C69 47.4 70.4 47.4 71.4 49M62.6 55C63.6 56.4 66.4 56.4 67.4 55" stroke="#3A2422" strokeWidth={1.6} strokeLinecap="round" fill="none" />
            <Circle cx={65} cy={52.4} r={1.9} fill="#3A2422" />
          </G>
        </G>
      ) : null}
      {id === 'know' ? (
        <G>
          <Path d="M10 24C24 18 38 20 50 28V84C38 76 24 74 10 80Z" fill={C} />
          <Path d="M90 24C76 18 62 20 50 28V84C62 76 76 74 90 80Z" fill="#F2E3CB" />
          <Path d="M18 36C26 33 34 34 42 38M18 47C26 44 34 45 42 49" stroke="#C9B49E" strokeWidth={2.6} strokeLinecap="round" fill="none" />
          <Path d="M20 60C23 62 25 64 27 68C30 60 35 55 41 52" stroke={G_} strokeWidth={5} strokeLinecap="round" fill="none" />
          <Path d="M61 40C61 32 79 31 79 41C79 49 70 48 70 57" stroke={R} strokeWidth={5.4} strokeLinecap="round" fill="none" />
          <Circle cx={70} cy={66} r={3.2} fill={R} />
        </G>
      ) : null}
      {id === 'touch' ? (
        <G>
          <Circle cx={36} cy={54} r={20} fill={B} />
          <Circle cx={64} cy={54} r={20} fill={R} />
          <Path d="M20 48C28 42 42 42 52 50M18 58C30 52 44 54 54 62M48 46C58 40 72 42 82 50M46 58C58 52 72 54 82 62" stroke="#FFFFFF" strokeOpacity={0.42} strokeWidth={2.2} fill="none" />
          <Path d="M50 34C42 27 39 23 41 18C43 14 48 15 50 19C52 15 57 14 59 18C61 23 58 27 50 34Z" fill={P} />
        </G>
      ) : null}
    </Svg>
  );
}
