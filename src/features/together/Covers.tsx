/** What lies on the shelf: a small drawing for every game. */
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import type { GameId } from '@/content/games';

const [R, B, Y, G_, P, C] = ['#C62A44', '#3F78A0', '#F0C258', '#6E9468', '#EFA3A0', '#FFFBF2'];
export function Cover({ id, size }: { id: GameId | 'touch'; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {id === 'carrom' ? (
        <G transform="rotate(-3 50 50)">
          <Rect x={9} y={9} width={82} height={82} rx={7} fill="#9A6A44" />
          <Path d="M13 24H87M13 50H20M80 50H87M13 77H87" stroke="#7C5233" strokeWidth={1} strokeOpacity={0.5} />
          <Rect x={17} y={17} width={66} height={66} rx={2} fill="#F0DDB9" />
          {[[21.6, 21.6], [78.4, 21.6], [21.6, 78.4], [78.4, 78.4]].map(([x, y]) => <Circle key={`${x}${y}`} cx={x} cy={y} r={5} fill="#3A2422" stroke="#C99F6C" strokeWidth={1.6} strokeDasharray="2 1.5" />)}
          <Path d="M31 71.6H69M31 75.4H69M31 28.4H69M31 24.6H69" stroke="#8E2036" strokeWidth={1.1} strokeDasharray="3 1.6" />
          {[[31, 73.5], [69, 73.5], [31, 26.5], [69, 26.5]].map(([x, y]) => <Circle key={`r${x}${y}`} cx={x} cy={y} r={2.6} fill={R} />)}
          <Circle cx={50} cy={50} r={14.5} stroke="#8E2036" strokeWidth={1.2} strokeDasharray="3 2" fill="none" />
          {[[50, 41, B], [57.8, 45.5, R], [57.8, 54.5, B], [50, 59, R], [42.2, 54.5, B], [42.2, 45.5, R], [66, 37, R]].map(([x, y, c], i) => (
            <G key={i}>
              <Circle cx={Number(x)} cy={Number(y)} r={4.3} fill={String(c)} />
              <Circle cx={Number(x)} cy={Number(y)} r={2.8} stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={0.8} fill="none" />
            </G>
          ))}
          <Circle cx={50} cy={50} r={4.3} fill={Y} />
          <Path d="M50 52.6C48.2 51 47.4 50 47.8 48.8C48.2 47.8 49.6 47.9 50 49C50.4 47.9 51.8 47.8 52.2 48.8C52.6 50 51.8 51 50 52.6Z" fill={R} />
          <Circle cx={58} cy={73.5} r={6} fill="#FFFBF2" stroke="#D9C0A2" strokeWidth={1.4} />
          <Circle cx={58} cy={73.5} r={3} stroke={R} strokeWidth={1.2} fill="none" />
        </G>
      ) : null}
      {id === 'cricket' ? (
        <G>
          <Path d="M70 40V88M78.5 40V88M87 40V88" stroke="#C99F6C" strokeWidth={4} strokeLinecap="round" />
          <Path d="M69.5 38.5H77M80 38.5H87.6" stroke="#8A5A36" strokeWidth={3} strokeLinecap="round" />
          <G transform="translate(4 14) scale(0.62) rotate(-8 50 66)">
            <Path d="M35 106H71Q75 106 75 110V126Q75 130 71 130H35Q31 130 31 126V110Q31 106 35 106Z" fill={C} />
            <Path d="M31 115H75M31 121H75" stroke={R} strokeWidth={3} />
            <Path d="M31 66L25 24M45 64L43 13M59 65L61 17M72 69L79 30" stroke={R} strokeWidth={14} strokeLinecap="round" />
            <Path d="M31 66L25 24M45 64L43 13M59 65L61 17M72 69L79 30" stroke="#FFFFFF" strokeOpacity={0.3} strokeWidth={3.4} strokeDasharray="3.4 4.4" strokeLinecap="round" />
            <Path d="M24 70C24 60 32 58 40 58H64C74 58 80 62 80 72C80 88 78 100 70 110H36C27 100 24 86 24 70Z" fill={R} />
            <Path d="M33 92L52 84" stroke="#8E2036" strokeWidth={15} strokeLinecap="round" />
            <Path d="M33 92L52 84" stroke={R} strokeWidth={12.6} strokeLinecap="round" />
          </G>
          <Circle cx={77} cy={22} r={9} fill={B} />
          <Path d="M70.4 16C75 20 75 25 71 28.6M83.6 16C79 20 79 25 83 28.6" stroke="#FFFFFF" strokeOpacity={0.8} strokeWidth={1.6} strokeDasharray="2 1.6" fill="none" />
        </G>
      ) : null}
      {id === 'boats' ? (
        <G>
          <Path d="M20 34L34 14L48 34ZM10 36H58L49 50H19Z" fill={C} />
          <Path d="M34 14V34L48 34ZM34 36L19 50H10L10 36Z" fill="#E3D2B8" />
          <Path d="M24 40H46M26 44.6H42" stroke="#B9A58F" strokeWidth={1.3} strokeDasharray="4 2.4" />
          <G transform="rotate(14 66 62)">
            <Path d="M52 60L66 40L80 60ZM42 62H90L81 76H51Z" fill={P} />
            <Path d="M66 40V60L80 60ZM66 62L51 76H42L42 62Z" fill="#D98A88" />
          </G>
          <Path d="M6 52q6 -5 12 0t12 0t12 0t12 0" stroke="#FFFFFF" strokeWidth={2.6} strokeLinecap="round" fill="none" />
          <Path d="M36 78q6 -5 12 0t12 0t12 0t12 0t10 -1" stroke="#FFFFFF" strokeWidth={2.6} strokeLinecap="round" fill="none" />
          <Circle cx={20} cy={78} r={6} stroke="#FFFFFF" strokeWidth={2} fill="none" />
          <Circle cx={20} cy={78} r={11.5} stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={1.8} strokeDasharray="5 3.4" fill="none" />
        </G>
      ) : null}
      {id === 'ludo' ? (
        <G transform="rotate(3 50 50)">
          <Rect x={11} y={11} width={78} height={78} rx={3} fill={C} />
          {[[14, 14, G_], [57, 14, B], [14, 57, R], [57, 57, Y]].map(([x, y, c], i) => (
            <G key={i}>
              <Rect x={Number(x)} y={Number(y)} width={29} height={29} rx={2} fill={String(c)} />
              <Rect x={Number(x) + 3} y={Number(y) + 3} width={23} height={23} rx={1.6} stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={1.3} strokeDasharray="3 2.2" fill="none" />
            </G>
          ))}
          <Path d="M47 43V14M53 43V14M47 57V86M53 57V86M43 47H14M43 53H14M57 47H86M57 53H86" stroke="#D9C6AC" strokeWidth={1.2} />
          <Path d="M50 58C45 53 43 50.6 44.4 47.6C45.8 45 49 45.6 50 48.4C51 45.6 54.2 45 55.6 47.6C57 50.6 55 53 50 58Z" fill={R} />
          <G transform="rotate(-14 70 70)">
            <Rect x={58} y={59} width={26} height={26} rx={5} fill="#FFFFFF" stroke="#D9C0A2" strokeWidth={1.2} />
            {[[64, 65], [71, 72], [78, 79], [78, 65], [64, 79]].map(([x, y]) => <Circle key={`${x}${y}`} cx={x} cy={y} r={2.4} fill={R} />)}
          </G>
        </G>
      ) : null}
      {id === 'tug' ? (
        <G>
          <Path d="M0 62q6 -5 12 0t12 0t12 0t12 0t12 0t12 0t12 0t12 0t6 -2V100H0Z" fill={B} />
          <Path d="M8 74q6 -4 12 0t12 0M56 82q6 -4 12 0t12 0" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={2} strokeLinecap="round" fill="none" />
          <Path d="M2 42C20 47 34 44 50 45S82 47 98 42" stroke="#C99F6C" strokeWidth={7} strokeLinecap="round" fill="none" />
          <Path d="M2 42C20 47 34 44 50 45S82 47 98 42" stroke="#8A5A36" strokeOpacity={0.6} strokeWidth={5} strokeDasharray="1.6 5" fill="none" />
          <Path d="M50 47L40 66L48 62L51 70L56 60ZM50 47L62 64L55 61Z" fill={R} />
          <Path d="M46 36L54 36L55 54L45 54Z" fill={R} />
          {[[14, 41, '#9A5B36'], [27, 45, '#9A5B36'], [73, 45, '#D79A55'], [86, 42, '#D79A55']].map(([x, y, c], i) => (
            <G key={i}>
              <Path d={`M${Number(x) - 8} ${Number(y) - 4}C${Number(x) - 7} ${Number(y) - 13} ${Number(x) + 7} ${Number(y) - 13} ${Number(x) + 8} ${Number(y) - 4}V${Number(y) + 5}C${Number(x) + 6} ${Number(y) + 11} ${Number(x) - 6} ${Number(y) + 11} ${Number(x) - 8} ${Number(y) + 5}Z`} fill={String(c)} stroke={String(c)} strokeWidth={2.6} strokeDasharray="1.4 2" />
              <Path d={`M${Number(x) - 3} ${Number(y) + 3}V${Number(y) + 7}M${Number(x) + 3} ${Number(y) + 3}V${Number(y) + 7}`} stroke="#3A2422" strokeOpacity={0.4} strokeWidth={1.6} strokeLinecap="round" />
            </G>
          ))}
        </G>
      ) : null}
      {id === 'fold' ? (
        <G>
          <Path d="M24 8L74 12L72 36L22 34Z" fill={C} />
          <Path d="M22 34L72 36L78 60L28 62Z" fill="#E9D9BF" />
          <Path d="M28 62L78 60L74 92L24 90Z" fill={C} />
          <Path d="M22 34L72 36M28 62L78 60" stroke="#C9B49E" strokeWidth={1.4} strokeDasharray="4 3" />
          <Path d="M42 33C34 30 33 17 48 15C62 15 62 29 55 34" stroke={R} strokeWidth={3.6} strokeLinecap="round" fill="none" />
          <Circle cx={44.6} cy={23} r={1.9} fill="#3A2422" />
          <Circle cx={52.6} cy={23.4} r={1.9} fill="#3A2422" />
          <Path d="M45 28q3.4 2.6 6.6 0" stroke="#3A2422" strokeWidth={1.6} strokeLinecap="round" fill="none" />
          <Path d="M43 35C32 42 34 56 45 61M56 36C68 42 68 54 60 60M40 47L28 42M66 46L75 52" stroke={B} strokeWidth={3.6} strokeLinecap="round" fill="none" />
          <Path d="M46 62L42 83H33M59 61L60 83H69" stroke={G_} strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </G>
      ) : null}
      {id === 'gelato' ? (
        <G>
          <Path d="M33 58H67L53 95Q50 99 47 95Z" fill="#DDA75F" />
          <Path d="M37 68L55 88M44 60L59 78M56 60L41 78M63 68L45 88" stroke="#B67F3E" strokeWidth={1.8} strokeDasharray="4 2.6" strokeLinecap="round" />
          {[[50, 51, '#B4C68E'], [47, 34, '#F6E49A'], [53, 17, P]].map(([x, y, c], i) => (
            <G key={i} transform={`translate(${x} ${y}) scale(0.4)`}>
              <Path d="M-40 8C-44 -22 -26 -41 0 -41S44 -22 40 8C43 17 33 23 27 15C22 24 11 25 7 16C2 25 -9 25 -13 16C-18 25 -29 23 -32 14C-37 20 -43 15 -40 8Z" fill={String(c)} stroke={String(c)} strokeWidth={5} strokeDasharray="2 3.4" strokeLinecap="round" />
              <Path d="M-24 -20C-17 -29 -8 -33 3 -33" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={5} strokeLinecap="round" fill="none" />
            </G>
          ))}
          <Path d="M72 24V52" stroke="#8A6A52" strokeWidth={2} strokeLinecap="round" />
          <Path d="M72 24L92 30L72 37Z" fill={R} />
        </G>
      ) : null}
      {id === 'word' ? (
        <G>
          {[[0, 0, C], [1, 0, Y], [2, 0, C], [0, 1, C], [1, 1, G_], [2, 1, Y], [0, 2, G_], [1, 2, G_], [2, 2, G_]].map(([x, y, c], i) => (
            <G key={i} transform={`translate(${14 + Number(x) * 25} ${12 + Number(y) * 26}) rotate(${((i * 5) % 5) - 2} 11 11)`}>
              <Rect width={22} height={23} rx={2.4} fill={String(c)} />
              <Rect x={2.4} y={2.4} width={17.2} height={18.2} rx={1.6} fill="none" stroke={c === C ? '#D9C6AC' : '#FFFFFF'} strokeOpacity={0.75} strokeWidth={1.3} strokeDasharray="3 2.2" strokeLinecap="round" />
            </G>
          ))}
          <Path d="M25 82C20 77 18 74 19.4 71C21 68 24 69 25 72C26 69 29 68 30.6 71C32 74 30 77 25 82Z" fill="#FFFBF2" />
          <Path d="M50 82C45 77 43 74 44.4 71C46 68 49 69 50 72C51 69 54 68 55.6 71C57 74 55 77 50 82Z" fill="#FFFBF2" />
          <Path d="M75 82C70 77 68 74 69.4 71C71 68 74 69 75 72C76 69 79 68 80.6 71C82 74 80 77 75 82Z" fill="#FFFBF2" />
        </G>
      ) : null}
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
