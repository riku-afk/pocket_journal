import { memo, useId, useMemo } from 'react';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Pattern, Rect, Stop } from 'react-native-svg';

export interface PaperDef {
  id: string;
  label: string;
  /** Swatch color for pickers */
  swatch: string;
}

export const papers: PaperDef[] = [
  { id: 'cream', label: 'Cream paper', swatch: '#F7EBDD' },
  { id: 'notebook', label: 'Notebook', swatch: '#FBF5E8' },
  { id: 'gingham', label: 'Pink gingham', swatch: '#F3CFCB' },
  { id: 'floral', label: 'Floral', swatch: '#F0D9C6' },
  { id: 'torn', label: 'Torn paper', swatch: '#D9BE9C' },
  { id: 'kraft', label: 'Kraft', swatch: '#D2B08A' },
  { id: 'blush', label: 'Blush', swatch: '#F4DCD6' },
  { id: 'sage', label: 'Sage', swatch: '#DCE0CB' },
  { id: 'butter', label: 'Butter', swatch: '#F3E3B3' },
  { id: 'sky', label: 'Mist', swatch: '#D6E2E6' },
  { id: 'lavender', label: 'Lilac', swatch: '#E3D8E6' },
];

export const paperById = (id?: string) => papers.find((p) => p.id === id) ?? papers[0];

/** Small deterministic PRNG so textures look identical in the editor, preview and export. */
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const SOLIDS: Record<string, string> = {
  blush: '#F4DCD6',
  sage: '#DCE0CB',
  butter: '#F3E3B3',
  sky: '#D6E2E6',
  lavender: '#E3D8E6',
  kraft: '#D2B08A',
};

function Speckles({ w, h, color, count, seed }: { w: number; h: number; color: string; count: number; seed: number }) {
  const dots = useMemo(() => {
    const r = seeded(seed);
    return Array.from({ length: count }, () => ({ x: r() * w, y: r() * h, r: 0.8 + r() * 2.2, o: 0.08 + r() * 0.16 }));
  }, [w, h, count, seed]);
  return (
    <G>
      {dots.map((d, i) => (
        <Circle key={i} cx={d.x} cy={d.y} r={d.r} fill={color} opacity={d.o} />
      ))}
    </G>
  );
}

function Vignette({ w, h, uid, strength = 0.14 }: { w: number; h: number; uid: string; strength?: number }) {
  return (
    <>
      <Defs>
        <LinearGradient id={`${uid}-vg`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#7A5A3F" stopOpacity={strength} />
          <Stop offset="0.12" stopColor="#7A5A3F" stopOpacity={0} />
          <Stop offset="0.88" stopColor="#7A5A3F" stopOpacity={0} />
          <Stop offset="1" stopColor="#7A5A3F" stopOpacity={strength} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={w} height={h} fill={`url(#${uid}-vg)`} />
    </>
  );
}

function Torn({ w, h, uid }: { w: number; h: number; uid: string }) {
  // A cream sheet with ragged top/bottom edges lying on kraft paper.
  const r1 = seeded(7);
  const r2 = seeded(21);
  const step = 18;
  const top: [number, number][] = [];
  const bottom: [number, number][] = [];
  for (let x = 0; x <= w + step; x += step) {
    top.push([x, 120 + (r1() - 0.5) * 34]);
    bottom.push([x, h - 110 + (r2() - 0.5) * 34]);
  }
  const outline = [...top, ...[...bottom].reverse()];
  const toPath = (dy: number) => `M${outline.map(([x, y]) => `${x} ${y + dy}`).join(' L')} Z`;
  return (
    <>
      <Rect x={0} y={0} width={w} height={h} fill="#CDAE88" />
      <Speckles w={w} h={h} color="#6B4C33" count={110} seed={5} />
      <Path d={toPath(8)} fill="#5B4333" opacity={0.18} />
      <Path d={toPath(0)} fill="#FAF1E2" />
      <Speckles w={w} h={h} color="#B79672" count={70} seed={9} />
      <Vignette w={w} h={h} uid={uid} strength={0.1} />
    </>
  );
}

function Floral({ w, h, uid }: { w: number; h: number; uid: string }) {
  const petals = [0, 72, 144, 216, 288];
  const flower = (cx: number, cy: number, s: number, fill: string, center: string) => (
    <G key={`${cx}-${cy}`} transform={`translate(${cx} ${cy}) scale(${s})`}>
      {petals.map((a) => (
        <Ellipse key={a} cx={0} cy={-14} rx={9} ry={14} fill={fill} transform={`rotate(${a})`} />
      ))}
      <Circle r={6} fill={center} />
    </G>
  );
  const leaf = (x: number, y: number, rot: number) => (
    <Ellipse key={`l${x}${y}`} cx={x} cy={y} rx={14} ry={5.5} fill="#92947A" opacity={0.7} transform={`rotate(${rot} ${x} ${y})`} />
  );
  return (
    <>
      <Defs>
        <Pattern id={`${uid}-fl`} x={0} y={0} width={240} height={240} patternUnits="userSpaceOnUse">
          <Rect width={240} height={240} fill="#F6E6D8" />
          {leaf(62, 40, -30)}
          {leaf(88, 30, 20)}
          {leaf(176, 150, 25)}
          {leaf(150, 168, -35)}
          {leaf(36, 190, 10)}
          {flower(60, 60, 1, '#DDA6A0', '#F3E3B3')}
          {flower(180, 180, 1.1, '#E9C4BE', '#C98583')}
          {flower(180, 50, 0.55, '#C9CDB4', '#F3E3B3')}
          {flower(50, 195, 0.6, '#EBD3A2', '#C98583')}
          <Circle cx={120} cy={120} r={4} fill="#C98583" opacity={0.6} />
          <Circle cx={128} cy={110} r={3} fill="#92947A" opacity={0.6} />
        </Pattern>
      </Defs>
      <Rect width={w} height={h} fill={`url(#${uid}-fl)`} />
      <Vignette w={w} h={h} uid={uid} strength={0.08} />
    </>
  );
}

function PaperBackgroundBase({ paper, width, height }: { paper?: string; width: number; height: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const w = width;
  const h = height;
  let body: React.ReactNode;

  switch (paper) {
    case 'notebook': {
      const lines: number[] = [];
      for (let y = 230; y < h; y += 56) lines.push(y);
      body = (
        <>
          <Rect width={w} height={h} fill="#FBF5E8" />
          <Speckles w={w} h={h} color="#A58B6A" count={50} seed={3} />
          {lines.map((y) => (
            <Rect key={y} x={0} y={y} width={w} height={2.4} fill="#A9C3CF" opacity={0.75} />
          ))}
          <Rect x={150} y={0} width={2.6} height={h} fill="#E39A9A" opacity={0.8} />
          <Rect x={158} y={0} width={1.4} height={h} fill="#E39A9A" opacity={0.5} />
          {[h * 0.2, h * 0.5, h * 0.8].map((y) => (
            <Circle key={y} cx={62} cy={y} r={20} fill="#E4D7C0" />
          ))}
          <Vignette w={w} h={h} uid={uid} />
        </>
      );
      break;
    }
    case 'gingham':
      body = (
        <>
          <Defs>
            <Pattern id={`${uid}-gh`} x={0} y={0} width={120} height={120} patternUnits="userSpaceOnUse">
              <Rect width={120} height={120} fill="#FCF1EC" />
              <Rect x={0} y={0} width={60} height={120} fill="#E8A9A5" opacity={0.42} />
              <Rect x={0} y={0} width={120} height={60} fill="#E8A9A5" opacity={0.42} />
            </Pattern>
          </Defs>
          <Rect width={w} height={h} fill={`url(#${uid}-gh)`} />
          <Vignette w={w} h={h} uid={uid} strength={0.08} />
        </>
      );
      break;
    case 'floral':
      body = <Floral w={w} h={h} uid={uid} />;
      break;
    case 'torn':
      body = <Torn w={w} h={h} uid={uid} />;
      break;
    case 'blush':
    case 'sage':
    case 'butter':
    case 'sky':
    case 'lavender':
    case 'kraft':
      body = (
        <>
          <Rect width={w} height={h} fill={SOLIDS[paper]} />
          <Speckles w={w} h={h} color="#6B4C33" count={40} seed={11} />
        </>
      );
      break;
    default:
      body = (
        <>
          <Rect width={w} height={h} fill="#F7EBDD" />
          <Speckles w={w} h={h} color="#8A6A4E" count={90} seed={2} />
          <Vignette w={w} h={h} uid={uid} />
        </>
      );
  }

  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice">
      {body}
    </Svg>
  );
}

/** Paper texture drawn in design units; scales to any output size. */
export const PaperBackground = memo(PaperBackgroundBase);
