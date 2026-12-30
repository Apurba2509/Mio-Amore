/** Small drawings for the page with what is new: 148 by 104, on a piece of coloured paper. */
import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from 'react-native-svg';

const HEART = 'M0 9.4C-6.4 4.2 -10.4 0.4 -10.4 -4C-10.4 -7.6 -7.8 -9.8 -4.9 -9.8C-2.7 -9.8 -0.9 -8.5 0 -6.5C0.9 -8.5 2.7 -9.8 4.9 -9.8C7.8 -9.8 10.4 -7.6 10.4 -4C10.4 0.4 6.4 4.2 0 9.4Z';
const spark = (n: number, from: number, to: number, turn = 0) => Array.from({ length: n }, (_, i) => {
  const a = ((i + turn) / n) * Math.PI * 2;
  return `M${(Math.cos(a) * from).toFixed(1)} ${(Math.sin(a) * from).toFixed(1)}L${(Math.cos(a) * to).toFixed(1)} ${(Math.sin(a) * to).toFixed(1)}`;
}).join('');

/** The harbour at night, and what flies above it is sewn. */
export function RocketsPicture({ w }: { w: number }) {
  return (
    <Svg width={w} height={(w * 104) / 148} viewBox="0 0 148 104">
      <Rect width={148} height={104} rx={2} fill="#22384F" />
      {[[18, 14], [58, 9], [92, 20], [132, 12], [74, 40], [10, 44], [140, 46]].map(([x, y]) => <Circle key={x} cx={x} cy={y} r={0.9} fill="#FFF1DA" />)}
      <G transform="translate(47 33)" fill="none" strokeLinecap="round">
        <Path d={HEART} transform="scale(2.15)" stroke="#F25C70" strokeWidth={1.5} strokeDasharray="3 1.9" />
        <Path d={HEART} transform="scale(1.25)" stroke="#FFF1DA" strokeWidth={1.5} strokeDasharray="2.6 2" />
      </G>
      <G transform="translate(108 35)" fill="none" strokeLinecap="round" strokeWidth={2.4}>
        <Path d={spark(12, 12, 21)} stroke="#8CC4F0" />
        <Path d={spark(8, 4, 8.5, 0.5)} stroke="#FFD36B" />
      </G>
      <Path d="M73 82C73.4 74 74.6 66 77 57" stroke="#FFD36B" strokeWidth={2.2} strokeDasharray="5 4.4" strokeLinecap="round" fill="none" />
      <G transform="translate(78.6 51)" stroke="#FFF1DA" strokeWidth={1.7} strokeLinecap="round"><Path d={spark(6, 1.6, 4.4, 0.5)} /></G>
      <Path d="M8 84V66L19 58L30 66V84ZM34 84V70H52V84ZM100 84V62L112 54L124 62V84ZM127 84V70H142V84Z" fill="#7B4A49" />
      <Path d="M33 70L43 63L53 70ZM126 70L134.5 64L143 70Z" fill="#B5574F" />
      {[[16, 70], [22.5, 70], [40, 75], [46, 75], [108, 67], [115, 67], [132, 75]].map(([x, y]) => <Rect key={x} x={x - 1.8} y={y} width={3.6} height={5} fill="#FFCF7A" />)}
      <Path d="M0 84H148V102Q148 104 146 104H2Q0 104 0 102Z" fill="#2F5E77" />
      <Path d="M36 91H58M42 97H52M98 91H118M104 97H112" stroke="#F25C70" strokeOpacity={0.6} strokeWidth={2} strokeLinecap="round" />
      <Path d="M8 93H20M68 95H84M128 94H140" stroke="#8CC4F0" strokeOpacity={0.5} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

/** Two prints. One of them is still under its cloth. */
export function PrintsPicture({ w }: { w: number }) {
  return (
    <Svg width={w} height={(w * 104) / 148} viewBox="0 0 148 104">
      <Defs>
        <ClipPath id="cup"><Rect x={-23} y={-29} width={46} height={46} /></ClipPath>
        <ClipPath id="cloth"><Rect x={-23} y={-29} width={46} height={46} /></ClipPath>
      </Defs>
      <Rect width={148} height={104} rx={2} fill="#B7D2DB" />
      <G transform="translate(46 54) rotate(-6)">
        <Rect x={-27} y={-32} width={56} height={68} rx={1} fill="#1C3F50" fillOpacity={0.2} />
        <Rect x={-28} y={-34} width={56} height={68} rx={1} fill="#FFFDF7" />
        <Rect x={-23} y={-29} width={46} height={46} fill="#F3D99A" />
        <G clipPath="url(#cup)">
          <Rect x={-23} y={5} width={46} height={13} fill="#C99F6C" />
          <Path d="M-12 -8H11V2Q11 10 3 10H-4Q-12 10 -12 2Z" fill="#C62A44" />
          <Path d="M11 -5H15Q18 -5 18 -1Q18 4 11 4" stroke="#C62A44" strokeWidth={3} fill="none" />
          <Path d="M-6 -13q3 -3 0 -6t0 -6M3 -13q3 -3 0 -6t0 -6" stroke="#FFFDF7" strokeWidth={2} strokeLinecap="round" fill="none" />
        </G>
        <Path d="M-12 25H12" stroke="#94766B" strokeWidth={1.8} strokeLinecap="round" />
      </G>
      <G transform="translate(103 50) rotate(5)">
        <Rect x={-27} y={-32} width={56} height={68} rx={1} fill="#1C3F50" fillOpacity={0.2} />
        <Rect x={-28} y={-34} width={56} height={68} rx={1} fill="#FFFDF7" />
        <G clipPath="url(#cloth)">
          <Rect x={-23} y={-29} width={46} height={46} fill="#F2CDC2" />
          {[-19, -10, -1, 8, 17].map((x) => <Path key={x} d={`M${x} -30C${x + 3} -14 ${x - 3} 2 ${x} 18`} stroke="#FFFBF2" strokeOpacity={0.75} strokeWidth={4} fill="none" />)}
          <Path d={HEART} transform="translate(0 -5) scale(0.95)" fill="#B0223C" />
        </G>
        <Path d="M-11 25H9" stroke="#94766B" strokeWidth={1.8} strokeLinecap="round" />
      </G>
      <G fill="#F3D99A" fillOpacity={0.92}>
        <Rect x={33} y={13} width={26} height={9} transform="rotate(-9 46 17)" />
        <Rect x={90} y={9} width={26} height={9} transform="rotate(3 103 13)" />
      </G>
    </Svg>
  );
}

/** The pile, and the one on top is on its way to "yes". */
export function CardsPicture({ w }: { w: number }) {
  const lines = (c: string) => <Path d="M-22 -4H22M-15 5H15" stroke={c} strokeWidth={2.4} strokeOpacity={0.55} strokeLinecap="round" />;
  return (
    <Svg width={w} height={(w * 104) / 148} viewBox="0 0 148 104">
      <Rect width={148} height={104} rx={2} fill="#C8D3B0" />
      <G transform="translate(66 59) rotate(5)">
        <Rect x={-43} y={-25} width={88} height={54} rx={3} fill="#2F3F22" fillOpacity={0.2} />
        <Rect x={-44} y={-27} width={88} height={54} rx={3} fill="#B7D2DB" />
      </G>
      <G transform="translate(66 57) rotate(-3)">
        <Rect x={-43} y={-25} width={88} height={54} rx={3} fill="#2F3F22" fillOpacity={0.2} />
        <Rect x={-44} y={-27} width={88} height={54} rx={3} fill="#F3D99A" />
      </G>
      <G transform="translate(84 48) rotate(11)">
        <Rect x={-42} y={-24} width={88} height={54} rx={3} fill="#2F3F22" fillOpacity={0.26} />
        <Rect x={-44} y={-27} width={88} height={54} rx={3} fill="#FFFAF0" />
        <Rect x={-40} y={-23} width={80} height={46} rx={2} stroke="#2F1B1B" strokeOpacity={0.16} fill="none" />
        <G transform="translate(-6 4)">{lines('#6A4A44')}</G>
        <G transform="translate(24 -13) rotate(-14)">
          <Rect x={-13} y={-7} width={26} height={14} rx={2} stroke="#B0223C" strokeWidth={2} fill="none" />
          <Path d="M-6 0L-1.6 3.6L6 -3.8" stroke="#B0223C" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </G>
      </G>
      <Path d="M122 82C130 80 135 75 138 68M138 68L132 70.5M138 68L139.5 74.5" stroke="#2F3F22" strokeOpacity={0.6} strokeWidth={2} strokeLinecap="round" fill="none" />
    </Svg>
  );
}
