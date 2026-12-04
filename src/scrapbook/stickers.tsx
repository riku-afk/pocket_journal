import { memo, useId, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Line, Path, Pattern, Rect } from 'react-native-svg';

import { fonts } from '@/constants/theme';

export type StickerCategory =
  | 'washi'
  | 'flowers'
  | 'hearts'
  | 'butterflies'
  | 'stamps'
  | 'stickers'
  | 'doodles'
  | 'clips'
  | 'labels';

export const stickerCategories: { id: StickerCategory; label: string }[] = [
  { id: 'washi', label: 'Washi tape' },
  { id: 'flowers', label: 'Dried flowers' },
  { id: 'hearts', label: 'Hearts & stars' },
  { id: 'butterflies', label: 'Butterflies' },
  { id: 'stamps', label: 'Stamps' },
  { id: 'stickers', label: 'Stickers' },
  { id: 'doodles', label: 'Doodles' },
  { id: 'clips', label: 'Clips & pins' },
  { id: 'labels', label: 'Labels' },
];

interface ArtProps {
  uid: string;
  tint?: string;
}

export interface StickerDef {
  id: string;
  category: StickerCategory;
  label: string;
  /** Washi tape and flowers are "decoration" elements; the rest are "sticker" elements. */
  type: 'sticker' | 'decoration';
  /** SVG viewBox size */
  vw: number;
  vh: number;
  /** Default width on the 1080-wide canvas */
  width: number;
  /** Whether a tint color can be applied */
  tintable?: boolean;
  art?: (p: ArtProps) => ReactNode;
  /** Label stickers are plain views with text. */
  text?: { value: string; bg: string; fg: string; shape: 'pill' | 'tag' | 'ticket' };
}

/* ------------------------------ helpers ------------------------------ */

const BROWN = '#80634F';
const ROSE = '#C98583';
const PINK = '#DDA6A0';
const OLIVE = '#92947A';

const HEART = 'M50 90 C18 67 6 49 6 32 C6 18 17 9 29 9 C38 9 46 14 50 22 C54 14 62 9 71 9 C83 9 94 18 94 32 C94 49 82 67 50 90Z';
const SPARKLE = 'M50 4 C54 34 66 46 96 50 C66 54 54 66 50 96 C46 66 34 54 4 50 C34 46 46 34 50 4Z';

function starPath(cx: number, cy: number, outer: number, inner: number) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join(' L')} Z`;
}

export function Blossom({
  cx,
  cy,
  r,
  petal,
  center,
  n = 5,
}: {
  cx: number;
  cy: number;
  r: number;
  petal: string;
  center: string;
  n?: number;
}) {
  return (
    <G transform={`translate(${cx} ${cy})`}>
      {Array.from({ length: n }, (_, i) => (
        <Ellipse key={i} cx={0} cy={-r * 0.62} rx={r * 0.42} ry={r * 0.62} fill={petal} transform={`rotate(${(360 / n) * i})`} />
      ))}
      <Circle r={r * 0.28} fill={center} />
    </G>
  );
}

export function Leaf({ x, y, rot, len = 16, fill = OLIVE }: { x: number; y: number; rot: number; len?: number; fill?: string }) {
  return <Ellipse cx={x} cy={y} rx={len} ry={len * 0.36} fill={fill} transform={`rotate(${rot} ${x} ${y})`} />;
}

/** Postage-stamp outline: a rectangle with semicircular bites cut along each edge (clockwise path). */
export function scallopRect(w: number, h: number, r: number, ox = 0, oy = 0) {
  let d = `M${ox} ${oy}`;
  const edge = (x0: number, y0: number, dx: number, dy: number, len: number) => {
    const n = Math.max(2, Math.round(len / (2 * r)));
    const step = len / n;
    for (let i = 0; i < n; i++) {
      const bx = ox + x0 + dx * step * i;
      const by = oy + y0 + dy * step * i;
      const f = (v: number) => v.toFixed(2);
      d += ` L${f(bx + dx * (step / 2 - r))} ${f(by + dy * (step / 2 - r))}`;
      d += ` A${r} ${r} 0 0 0 ${f(bx + dx * (step / 2 + r))} ${f(by + dy * (step / 2 + r))}`;
      d += ` L${f(bx + dx * step)} ${f(by + dy * step)}`;
    }
  };
  edge(0, 0, 1, 0, w);
  edge(w, 0, 0, 1, h);
  edge(w, h, -1, 0, w);
  edge(0, h, 0, -1, h);
  return `${d} Z`;
}

const zig = (w: number, h: number, t: number) => {
  // washi tape with zig-zag torn ends
  const n = Math.round(h / 7);
  const s = h / n;
  let right = '';
  let left = '';
  for (let i = 0; i < n; i++) {
    right += ` L${w - (i % 2 === 0 ? t : 0)} ${(i * s).toFixed(1)}`;
    left += ` L${i % 2 === 0 ? t : 0} ${(h - i * s).toFixed(1)}`;
  }
  return `M${t} 0 L${w - t} 0${right} L${w - t} ${h} L${t} ${h}${left} Z`;
};

/* ------------------------------- washi -------------------------------- */

function washi(
  id: string,
  label: string,
  base: string,
  motif: (uid: string) => ReactNode,
): StickerDef {
  return {
    id,
    label,
    category: 'washi',
    type: 'decoration',
    vw: 200,
    vh: 56,
    width: 430,
    art: ({ uid }) => (
      <>
        <Defs>
          <Pattern id={`${uid}-w`} x={0} y={0} width={28} height={28} patternUnits="userSpaceOnUse">
            {motif(uid)}
          </Pattern>
        </Defs>
        <G opacity={0.9}>
          <Path d={zig(200, 56, 5)} fill={base} />
          <Path d={zig(200, 56, 5)} fill={`url(#${uid}-w)`} />
        </G>
      </>
    ),
  };
}

const washiDefs: StickerDef[] = [
  washi('washi-rose-dots', 'Rose dots', '#E6B1AB', () => (
    <>
      <Circle cx={7} cy={7} r={3} fill="#FFF8EC" opacity={0.85} />
      <Circle cx={21} cy={21} r={3} fill="#FFF8EC" opacity={0.85} />
    </>
  )),
  washi('washi-sage-stripe', 'Sage stripes', '#B9BF9E', () => (
    <>
      <Rect x={0} y={0} width={28} height={7} fill="#FFF8EC" opacity={0.55} />
      <Rect x={0} y={14} width={28} height={7} fill="#FFF8EC" opacity={0.55} />
    </>
  )),
  washi('washi-gingham', 'Pink gingham', '#FBE8E3', () => (
    <>
      <Rect x={0} y={0} width={14} height={28} fill="#E8A9A5" opacity={0.55} />
      <Rect x={0} y={0} width={28} height={14} fill="#E8A9A5" opacity={0.55} />
    </>
  )),
  washi('washi-butter-hearts', 'Butter hearts', '#F2DE9E', () => (
    <G transform="translate(14 14) scale(0.14) translate(-50 -50)">
      <Path d={HEART} fill="#C98583" opacity={0.75} />
    </G>
  )),
  washi('washi-kraft', 'Kraft dashes', '#CFAC84', () => (
    <>
      <Rect x={4} y={6} width={9} height={2.4} fill="#FFF8EC" opacity={0.6} />
      <Rect x={16} y={20} width={9} height={2.4} fill="#FFF8EC" opacity={0.6} />
    </>
  )),
  washi('washi-lilac-check', 'Lilac check', '#D5C8DC', () => (
    <>
      <Rect x={0} y={0} width={14} height={14} fill="#FFF8EC" opacity={0.5} />
      <Rect x={14} y={14} width={14} height={14} fill="#FFF8EC" opacity={0.5} />
    </>
  )),
  washi('washi-flower', 'Little flowers', '#F7EBDD', () => (
    <>
      <Blossom cx={14} cy={14} r={9} petal="#DDA6A0" center="#F3E3B3" />
    </>
  )),
];

/* ------------------------------- flowers ------------------------------ */

const flowerDefs: StickerDef[] = [
  {
    id: 'flower-lavender',
    label: 'Lavender',
    category: 'flowers',
    type: 'decoration',
    vw: 60,
    vh: 150,
    width: 150,
    art: () => (
      <>
        <Path d="M30 148 C29 110 32 70 30 14" stroke="#8B8F6C" strokeWidth={2} fill="none" strokeLinecap="round" />
        {Array.from({ length: 8 }, (_, i) => {
          const y = 22 + i * 12;
          return (
            <G key={i}>
              <Ellipse cx={22} cy={y} rx={4} ry={8} fill={i % 2 ? '#9C86B0' : '#B7A3C4'} transform={`rotate(-28 22 ${y})`} />
              <Ellipse cx={38} cy={y + 4} rx={4} ry={8} fill={i % 2 ? '#B7A3C4' : '#9C86B0'} transform={`rotate(28 38 ${y + 4})`} />
            </G>
          );
        })}
        <Ellipse cx={30} cy={12} rx={4} ry={9} fill="#9C86B0" />
        <Leaf x={20} y={118} rot={-50} len={18} fill="#8B8F6C" />
      </>
    ),
  },
  {
    id: 'flower-daisy',
    label: 'Daisy',
    category: 'flowers',
    type: 'decoration',
    vw: 100,
    vh: 150,
    width: 190,
    art: () => (
      <>
        <Path d="M50 148 C48 112 52 86 50 56" stroke="#8B8F6C" strokeWidth={2.4} fill="none" strokeLinecap="round" />
        <Leaf x={36} y={110} rot={-35} len={20} fill="#92947A" />
        <Leaf x={64} y={94} rot={35} len={17} fill="#A3A58B" />
        <G transform="translate(50 38)">
          {Array.from({ length: 12 }, (_, i) => (
            <Ellipse key={i} cx={0} cy={-18} rx={5.2} ry={15} fill="#FFFAF0" stroke="#E6D9C4" strokeWidth={0.8} transform={`rotate(${i * 30})`} />
          ))}
          <Circle r={9} fill="#E4B95A" />
          <Circle r={4} fill="#C98A3A" opacity={0.6} />
        </G>
      </>
    ),
  },
  {
    id: 'flower-wild',
    label: 'Wildflowers',
    category: 'flowers',
    type: 'decoration',
    vw: 100,
    vh: 150,
    width: 190,
    art: () => (
      <>
        <Path d="M50 148 C48 110 52 80 50 52" stroke="#8B8F6C" strokeWidth={2} fill="none" strokeLinecap="round" />
        <Path d="M50 100 C38 88 30 76 26 62" stroke="#8B8F6C" strokeWidth={1.8} fill="none" strokeLinecap="round" />
        <Path d="M50 88 C62 78 70 66 74 50" stroke="#8B8F6C" strokeWidth={1.8} fill="none" strokeLinecap="round" />
        <Leaf x={40} y={124} rot={-40} len={14} />
        <Leaf x={60} y={116} rot={40} len={13} fill="#A3A58B" />
        <Blossom cx={50} cy={44} r={15} petal="#DDA6A0" center="#F3E3B3" />
        <Blossom cx={26} cy={56} r={11} petal="#F0D5A0" center="#C98583" />
        <Blossom cx={74} cy={44} r={11} petal="#E9C4BE" center="#92947A" />
      </>
    ),
  },
  {
    id: 'flower-leaves',
    label: 'Leaf branch',
    category: 'flowers',
    type: 'decoration',
    vw: 70,
    vh: 150,
    width: 140,
    art: () => (
      <>
        <Path d="M35 148 C34 100 37 60 35 12" stroke="#7F8466" strokeWidth={2} fill="none" strokeLinecap="round" />
        {[26, 48, 70, 92, 114].map((y, i) => (
          <G key={y}>
            <Leaf x={22} y={y} rot={-38} len={16} fill={i % 2 ? '#92947A' : '#A9AC90'} />
            <Leaf x={48} y={y + 10} rot={38} len={16} fill={i % 2 ? '#A9AC90' : '#92947A'} />
          </G>
        ))}
        <Leaf x={35} y={12} rot={90} len={12} fill="#92947A" />
      </>
    ),
  },
  {
    id: 'flower-blossom',
    label: 'Pressed blossom',
    category: 'flowers',
    type: 'decoration',
    vw: 100,
    vh: 100,
    width: 180,
    art: () => (
      <G transform="translate(50 50)">
        {Array.from({ length: 5 }, (_, i) => (
          <G key={i} transform={`rotate(${i * 72})`}>
            <Ellipse cx={0} cy={-24} rx={19} ry={25} fill={i % 2 ? '#E9C4BE' : '#F0D0CA'} stroke="#D49A96" strokeWidth={0.8} />
            <Path d="M0 -10 L0 -42" stroke="#D49A96" strokeWidth={0.7} />
          </G>
        ))}
        <Circle r={9} fill="#F3E3B3" />
        {Array.from({ length: 7 }, (_, i) => (
          <Circle key={i} cx={Math.cos((i * Math.PI * 2) / 7) * 6} cy={Math.sin((i * Math.PI * 2) / 7) * 6} r={1.6} fill="#C98A3A" />
        ))}
      </G>
    ),
  },
  {
    id: 'flower-wheat',
    label: 'Dried grass',
    category: 'flowers',
    type: 'decoration',
    vw: 60,
    vh: 150,
    width: 130,
    art: () => (
      <>
        <Path d="M30 148 C30 110 31 70 30 24" stroke="#B59A6E" strokeWidth={2} fill="none" strokeLinecap="round" />
        {Array.from({ length: 7 }, (_, i) => {
          const y = 24 + i * 11;
          return (
            <G key={i}>
              <Ellipse cx={22} cy={y + 4} rx={4} ry={9} fill="#D8BE8A" transform={`rotate(-32 22 ${y + 4})`} />
              <Ellipse cx={38} cy={y + 4} rx={4} ry={9} fill="#CDB07A" transform={`rotate(32 38 ${y + 4})`} />
            </G>
          );
        })}
        <Ellipse cx={30} cy={14} rx={4} ry={11} fill="#D8BE8A" />
      </>
    ),
  },
  {
    id: 'flower-berries',
    label: 'Berry sprig',
    category: 'flowers',
    type: 'decoration',
    vw: 90,
    vh: 120,
    width: 160,
    art: () => (
      <>
        <Path d="M20 118 C30 84 46 60 70 30" stroke="#7F8466" strokeWidth={2} fill="none" strokeLinecap="round" />
        <Path d="M42 74 C52 74 60 80 64 90" stroke="#7F8466" strokeWidth={1.6} fill="none" strokeLinecap="round" />
        <Path d="M54 52 C44 48 38 40 36 30" stroke="#7F8466" strokeWidth={1.6} fill="none" strokeLinecap="round" />
        <Circle cx={70} cy={28} r={8} fill="#B5605E" />
        <Circle cx={36} cy={28} r={7} fill="#C98583" />
        <Circle cx={64} cy={92} r={7} fill="#C98583" />
        <Circle cx={51} cy={60} r={6} fill="#B5605E" />
        <Leaf x={30} y={92} rot={-30} len={15} />
        <Leaf x={54} y={42} rot={-60} len={13} fill="#A3A58B" />
      </>
    ),
  },
];

/* ------------------------------ hearts & stars ------------------------ */

const heartsDefs: StickerDef[] = [
  {
    id: 'heart-rose',
    label: 'Rose heart',
    category: 'hearts',
    type: 'sticker',
    vw: 100,
    vh: 100,
    width: 170,
    tintable: true,
    art: ({ tint }) => (
      <>
        <Path d={HEART} fill={tint ?? ROSE} />
        <Path d="M22 28 C24 20 31 17 37 19" stroke="#FFF8EC" strokeWidth={4} strokeLinecap="round" fill="none" opacity={0.55} />
      </>
    ),
  },
  {
    id: 'heart-blush',
    label: 'Blush heart',
    category: 'hearts',
    type: 'sticker',
    vw: 100,
    vh: 100,
    width: 170,
    art: () => <Path d={HEART} fill="#F0C6C0" stroke="#D49A96" strokeWidth={2.5} strokeLinejoin="round" />,
  },
  {
    id: 'heart-outline',
    label: 'Heart outline',
    category: 'hearts',
    type: 'sticker',
    vw: 100,
    vh: 100,
    width: 170,
    tintable: true,
    art: ({ tint }) => (
      <Path d={HEART} fill="none" stroke={tint ?? ROSE} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" strokeDasharray="1 0" />
    ),
  },
  {
    id: 'hearts-trio',
    label: 'Heart trio',
    category: 'hearts',
    type: 'sticker',
    vw: 140,
    vh: 100,
    width: 250,
    art: () => (
      <>
        <G transform="translate(0 20) scale(0.6)">
          <Path d={HEART} fill="#E9B5AE" />
        </G>
        <G transform="translate(38 -2) scale(0.78)">
          <Path d={HEART} fill={ROSE} />
        </G>
        <G transform="translate(84 28) scale(0.52)">
          <Path d={HEART} fill="#F0D0CA" stroke="#D49A96" strokeWidth={3} />
        </G>
      </>
    ),
  },
  {
    id: 'star-butter',
    label: 'Star',
    category: 'hearts',
    type: 'sticker',
    vw: 100,
    vh: 100,
    width: 160,
    tintable: true,
    art: ({ tint }) => <Path d={starPath(50, 52, 46, 20)} fill={tint ?? '#F0D58A'} stroke="#D9B35C" strokeWidth={2.5} strokeLinejoin="round" />,
  },
  {
    id: 'star-outline',
    label: 'Star outline',
    category: 'hearts',
    type: 'sticker',
    vw: 100,
    vh: 100,
    width: 160,
    tintable: true,
    art: ({ tint }) => <Path d={starPath(50, 52, 46, 20)} fill="none" stroke={tint ?? BROWN} strokeWidth={4} strokeLinejoin="round" />,
  },
  {
    id: 'sparkle-cream',
    label: 'Sparkle',
    category: 'hearts',
    type: 'sticker',
    vw: 100,
    vh: 100,
    width: 150,
    tintable: true,
    art: ({ tint }) => <Path d={SPARKLE} fill={tint ?? '#FFF8EC'} stroke="#D9C5A8" strokeWidth={2} strokeLinejoin="round" />,
  },
  {
    id: 'sparkles-trio',
    label: 'Sparkles',
    category: 'hearts',
    type: 'sticker',
    vw: 120,
    vh: 110,
    width: 220,
    art: () => (
      <>
        <G transform="translate(0 26) scale(0.82)">
          <Path d={SPARKLE} fill="#F0D58A" />
        </G>
        <G transform="translate(68 0) scale(0.4)">
          <Path d={SPARKLE} fill={ROSE} />
        </G>
        <G transform="translate(76 62) scale(0.34)">
          <Path d={SPARKLE} fill={OLIVE} />
        </G>
      </>
    ),
  },
];

/* ------------------------------ butterflies --------------------------- */

function butterfly(id: string, label: string, wing: string, wing2: string, dot: string): StickerDef {
  return {
    id,
    label,
    category: 'butterflies',
    type: 'sticker',
    vw: 100,
    vh: 100,
    width: 190,
    art: () => {
      const upper = 'M50 48 C34 8 6 10 8 36 C10 52 34 56 50 48Z';
      const lower = 'M50 52 C32 54 14 74 28 88 C42 96 50 72 50 52Z';
      return (
        <>
          {[1, -1].map((dir) => (
            <G key={dir} transform={dir === -1 ? 'translate(100 0) scale(-1 1)' : undefined}>
              <Path d={upper} fill={wing} stroke="#7A5A47" strokeWidth={1.6} strokeLinejoin="round" />
              <Path d={lower} fill={wing2} stroke="#7A5A47" strokeWidth={1.6} strokeLinejoin="round" />
              <Circle cx={25} cy={30} r={5} fill={dot} opacity={0.85} />
              <Circle cx={30} cy={76} r={3.5} fill={dot} opacity={0.85} />
            </G>
          ))}
          <Ellipse cx={50} cy={54} rx={3.4} ry={20} fill="#5E4636" />
          <Path d="M49 36 C44 24 40 20 36 18" stroke="#5E4636" strokeWidth={1.6} fill="none" strokeLinecap="round" />
          <Path d="M51 36 C56 24 60 20 64 18" stroke="#5E4636" strokeWidth={1.6} fill="none" strokeLinecap="round" />
        </>
      );
    },
  };
}

const butterflyDefs: StickerDef[] = [
  butterfly('butterfly-rose', 'Rose butterfly', '#E9B5AE', '#F3D3CD', '#FFF8EC'),
  butterfly('butterfly-sage', 'Sage butterfly', '#B9BF9E', '#D5D9C0', '#FFF8EC'),
  butterfly('butterfly-butter', 'Butter butterfly', '#F2DE9E', '#F7ECC4', '#C98583'),
  butterfly('butterfly-lilac', 'Lilac butterfly', '#CDBFD6', '#E3D8E6', '#FFF8EC'),
];

/* -------------------------------- stamps ------------------------------ */

const stampOuter = scallopRect(100, 124, 3.4);

function stamp(id: string, label: string, paper: string, motif: ReactNode): StickerDef {
  return {
    id,
    label,
    category: 'stamps',
    type: 'sticker',
    vw: 100,
    vh: 124,
    width: 210,
    art: () => (
      <>
        <Path d={stampOuter} fill={paper} transform="translate(1.5 2.5)" opacity={0.18} />
        <Path d={stampOuter} fill={paper} />
        <Rect x={10} y={10} width={80} height={86} fill="#FFF8EC" opacity={0.55} stroke="#B89B7C" strokeWidth={1.2} />
        {motif}
        <Rect x={12} y={104} width={34} height={4} rx={2} fill="#A58B6A" opacity={0.7} />
        <Rect x={12} y={111} width={22} height={3} rx={1.5} fill="#A58B6A" opacity={0.5} />
        <Circle cx={80} cy={108} r={7} fill="none" stroke="#A58B6A" strokeWidth={1.4} opacity={0.7} />
      </>
    ),
  };
}

const stampDefs: StickerDef[] = [
  stamp(
    'stamp-flower',
    'Flower stamp',
    '#F6E6D3',
    <>
      <Blossom cx={50} cy={50} r={26} petal="#DDA6A0" center="#F3E3B3" />
      <Leaf x={28} y={80} rot={-20} len={12} />
      <Leaf x={72} y={80} rot={20} len={12} />
    </>,
  ),
  stamp(
    'stamp-heart',
    'Heart stamp',
    '#F4DCD6',
    <G transform="translate(18 20) scale(0.64)">
      <Path d={HEART} fill={ROSE} />
    </G>,
  ),
  stamp(
    'stamp-house',
    'Home stamp',
    '#DCE0CB',
    <>
      <Path d="M24 56 L50 30 L76 56 L76 82 L24 82 Z" fill="#E9C4BE" stroke="#80634F" strokeWidth={2} strokeLinejoin="round" />
      <Rect x={44} y={62} width={12} height={20} fill="#80634F" opacity={0.75} />
      <Path d="M20 58 L50 26 L80 58" fill="none" stroke="#80634F" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
    </>,
  ),
  {
    id: 'stamp-postmark',
    label: 'Postmark',
    category: 'stamps',
    type: 'sticker',
    vw: 170,
    vh: 90,
    width: 280,
    art: () => (
      <G opacity={0.78} stroke="#6B5545" fill="none" strokeLinecap="round">
        <Circle cx={45} cy={45} r={38} strokeWidth={3} />
        <Circle cx={45} cy={45} r={29} strokeWidth={1.5} />
        {Array.from({ length: 16 }, (_, i) => {
          const a = (i / 16) * Math.PI * 2;
          return <Line key={i} x1={45 + Math.cos(a) * 31} y1={45 + Math.sin(a) * 31} x2={45 + Math.cos(a) * 35} y2={45 + Math.sin(a) * 35} strokeWidth={1.6} />;
        })}
        <Line x1={34} y1={45} x2={56} y2={45} strokeWidth={3} />
        <Line x1={37} y1={36} x2={53} y2={36} strokeWidth={2} />
        <Line x1={37} y1={54} x2={53} y2={54} strokeWidth={2} />
        {[28, 40, 52, 64].map((y) => (
          <Path key={y} d={`M92 ${y} q10 -8 20 0 t20 0 t20 0`} strokeWidth={3} />
        ))}
      </G>
    ),
  },
];

/* ------------------------------- stickers ----------------------------- */

const stickerDefs: StickerDef[] = [
  {
    id: 'sticker-coffee',
    label: 'Coffee',
    category: 'stickers',
    type: 'sticker',
    vw: 100,
    vh: 100,
    width: 200,
    art: () => (
      <>
        <Ellipse cx={50} cy={82} rx={40} ry={9} fill="#E9D7C0" stroke="#A58B6A" strokeWidth={2} />
        <Path d="M20 40 L80 40 C80 66 70 80 50 80 C30 80 20 66 20 40Z" fill="#FFF8EC" stroke="#80634F" strokeWidth={3} strokeLinejoin="round" />
        <Path d="M80 46 C96 44 96 66 76 66" fill="none" stroke="#80634F" strokeWidth={3.5} strokeLinecap="round" />
        <Ellipse cx={50} cy={40} rx={30} ry={6} fill="#A9755A" stroke="#80634F" strokeWidth={2} />
        <Path d="M40 30 C36 22 44 18 40 10 M54 30 C50 22 58 18 54 10" fill="none" stroke="#B9A18B" strokeWidth={2.6} strokeLinecap="round" />
        <Path d="M30 52 C30 62 36 70 44 72" fill="none" stroke={PINK} strokeWidth={3} strokeLinecap="round" />
      </>
    ),
  },
  {
    id: 'sticker-camera',
    label: 'Camera',
    category: 'stickers',
    type: 'sticker',
    vw: 100,
    vh: 100,
    width: 200,
    art: () => (
      <>
        <Rect x={8} y={30} width={84} height={56} rx={10} fill="#E9C4BE" stroke="#80634F" strokeWidth={3} />
        <Path d="M30 30 L36 18 L64 18 L70 30" fill="#C98583" stroke="#80634F" strokeWidth={3} strokeLinejoin="round" />
        <Circle cx={50} cy={58} r={22} fill="#FFF8EC" stroke="#80634F" strokeWidth={3} />
        <Circle cx={50} cy={58} r={14} fill="#7A8C95" stroke="#80634F" strokeWidth={2.5} />
        <Circle cx={45} cy={53} r={4} fill="#FFF8EC" opacity={0.8} />
        <Rect x={76} y={37} width={10} height={6} rx={2} fill="#F3E3B3" stroke="#80634F" strokeWidth={1.6} />
      </>
    ),
  },
  {
    id: 'sticker-sun',
    label: 'Sun',
    category: 'stickers',
    type: 'sticker',
    vw: 100,
    vh: 100,
    width: 190,
    art: () => (
      <>
        {Array.from({ length: 12 }, (_, i) => (
          <Rect key={i} x={47} y={4} width={6} height={16} rx={3} fill="#E4B95A" transform={`rotate(${i * 30} 50 50)`} />
        ))}
        <Circle cx={50} cy={50} r={26} fill="#F3D88E" stroke="#D9B35C" strokeWidth={3} />
        <Circle cx={42} cy={46} r={2.6} fill="#80634F" />
        <Circle cx={58} cy={46} r={2.6} fill="#80634F" />
        <Path d="M42 58 C47 64 53 64 58 58" fill="none" stroke="#80634F" strokeWidth={2.6} strokeLinecap="round" />
      </>
    ),
  },
  {
    id: 'sticker-moon',
    label: 'Moon',
    category: 'stickers',
    type: 'sticker',
    vw: 100,
    vh: 100,
    width: 180,
    art: () => (
      <>
        <Path d="M64 10 C36 14 18 36 22 62 C26 86 52 96 74 88 C48 82 40 56 50 34 C54 24 58 16 64 10Z" fill="#F3E3B3" stroke="#D9B35C" strokeWidth={3} strokeLinejoin="round" />
        <Path d={starPath(76, 30, 9, 4)} fill="#F0D58A" />
        <Path d={starPath(84, 58, 6, 2.6)} fill="#F0D58A" />
      </>
    ),
  },
  {
    id: 'sticker-rainbow',
    label: 'Rainbow',
    category: 'stickers',
    type: 'sticker',
    vw: 120,
    vh: 80,
    width: 240,
    art: () => (
      <>
        {[
          ['#E39A9A', 52],
          ['#F0C27A', 42],
          ['#F3E3B3', 32],
          ['#B9BF9E', 22],
        ].map(([c, r]) => (
          <Path key={String(c)} d={`M${60 - Number(r)} 70 A${r} ${r} 0 0 1 ${60 + Number(r)} 70`} fill="none" stroke={String(c)} strokeWidth={10} />
        ))}
        <Ellipse cx={14} cy={68} rx={14} ry={8} fill="#FFF8EC" stroke="#E3D3BD" strokeWidth={1.5} />
        <Ellipse cx={106} cy={68} rx={14} ry={8} fill="#FFF8EC" stroke="#E3D3BD" strokeWidth={1.5} />
      </>
    ),
  },
  {
    id: 'sticker-cherries',
    label: 'Cherries',
    category: 'stickers',
    type: 'sticker',
    vw: 100,
    vh: 100,
    width: 180,
    art: () => (
      <>
        <Path d="M30 66 C34 40 46 22 58 12 M72 70 C66 44 62 26 58 12" fill="none" stroke="#7F8466" strokeWidth={3} strokeLinecap="round" />
        <Leaf x={70} y={16} rot={-20} len={18} />
        <Circle cx={30} cy={72} r={17} fill="#C0504F" stroke="#8E3A3A" strokeWidth={2} />
        <Circle cx={72} cy={76} r={17} fill="#CF6463" stroke="#8E3A3A" strokeWidth={2} />
        <Circle cx={24} cy={66} r={4} fill="#FFF8EC" opacity={0.6} />
        <Circle cx={66} cy={70} r={4} fill="#FFF8EC" opacity={0.6} />
      </>
    ),
  },
  {
    id: 'sticker-envelope',
    label: 'Love letter',
    category: 'stickers',
    type: 'sticker',
    vw: 100,
    vh: 80,
    width: 220,
    art: () => (
      <>
        <Rect x={6} y={10} width={88} height={60} rx={5} fill="#FFF8EC" stroke="#80634F" strokeWidth={3} />
        <Path d="M6 14 L50 46 L94 14" fill="none" stroke="#80634F" strokeWidth={3} strokeLinejoin="round" />
        <G transform="translate(38 32) scale(0.24)">
          <Path d={HEART} fill={ROSE} />
        </G>
      </>
    ),
  },
  {
    id: 'sticker-tulip',
    label: 'Tulip',
    category: 'stickers',
    type: 'sticker',
    vw: 100,
    vh: 120,
    width: 160,
    art: () => (
      <>
        <Path d="M50 116 C48 90 52 74 50 58" stroke="#7F8466" strokeWidth={4} fill="none" strokeLinecap="round" />
        <Path d="M50 100 C30 96 22 80 22 64 C36 70 46 82 50 100Z" fill="#92947A" />
        <Path d="M50 92 C68 90 76 76 78 62 C64 66 54 76 50 92Z" fill="#A9AC90" />
        <Path d="M28 22 C28 44 36 58 50 58 C64 58 72 44 72 22 L62 32 L50 14 L38 32 Z" fill="#E39A9A" stroke="#B5605E" strokeWidth={2.4} strokeLinejoin="round" />
      </>
    ),
  },
];

/* -------------------------------- doodles ----------------------------- */

function doodle(id: string, label: string, vw: number, vh: number, width: number, draw: (stroke: string) => ReactNode): StickerDef {
  return {
    id,
    label,
    category: 'doodles',
    type: 'sticker',
    vw,
    vh,
    width,
    tintable: true,
    art: ({ tint }) => <G fill="none" stroke={tint ?? BROWN} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round">{draw(tint ?? BROWN)}</G>,
  };
}

const doodleDefs: StickerDef[] = [
  doodle('doodle-squiggle', 'Squiggle', 200, 40, 320, () => (
    <Path d="M8 22 C20 4 30 4 40 20 C50 36 60 36 70 20 C80 4 90 4 100 20 C110 36 120 36 130 20 C140 4 150 4 160 20 C170 36 180 34 192 18" />
  )),
  doodle('doodle-arrow', 'Arrow', 160, 100, 240, () => (
    <>
      <Path d="M10 80 C40 90 90 80 110 40 C118 26 122 20 128 12" />
      <Path d="M108 14 L130 10 L132 34" />
    </>
  )),
  doodle('doodle-underline', 'Underline', 220, 30, 340, () => (
    <>
      <Path d="M8 18 C60 8 120 22 212 10" />
      <Path d="M30 26 C80 20 130 28 190 22" strokeWidth={2.6} />
    </>
  )),
  doodle('doodle-circle', 'Scribble circle', 140, 110, 280, () => (
    <Path d="M70 10 C28 8 8 34 12 58 C16 88 56 102 92 94 C124 86 136 58 126 34 C118 14 90 8 56 16" />
  )),
  doodle('doodle-spiral', 'Spiral', 100, 100, 150, () => (
    <Path d="M50 50 C54 46 60 50 58 56 C54 66 40 64 40 52 C40 36 62 34 70 48 C78 66 62 82 44 78 C22 72 18 44 32 30 C48 14 78 20 86 40" />
  )),
  doodle('doodle-smile', 'Smiley', 100, 100, 150, () => (
    <>
      <Circle cx={50} cy={50} r={38} />
      <Circle cx={38} cy={42} r={2} />
      <Circle cx={62} cy={42} r={2} />
      <Path d="M32 58 C40 72 60 72 68 58" />
    </>
  )),
  doodle('doodle-dots', 'Dotted trail', 220, 40, 340, () => (
    <>
      {Array.from({ length: 12 }, (_, i) => (
        <Circle key={i} cx={12 + i * 17} cy={20 + Math.sin(i * 0.9) * 10} r={1.5} strokeWidth={5} />
      ))}
    </>
  )),
  doodle('doodle-cloud', 'Cloud', 140, 90, 230, () => (
    <Path d="M32 70 C10 70 8 42 30 40 C30 18 62 12 72 32 C94 22 116 40 106 58 C124 60 122 72 104 72 Z" />
  )),
];

/* ---------------------------------- clips ----------------------------- */

function paperClip(id: string, label: string, color: string): StickerDef {
  return {
    id,
    label,
    category: 'clips',
    type: 'sticker',
    vw: 50,
    vh: 120,
    width: 74,
    art: () => (
      <>
        <Path d="M14 92 L14 28 C14 6 40 6 40 28 L40 84 C40 100 22 100 22 84 L22 36" fill="none" stroke="#00000022" strokeWidth={5} strokeLinecap="round" transform="translate(1.5 2)" />
        <Path d="M14 92 L14 28 C14 6 40 6 40 28 L40 84 C40 100 22 100 22 84 L22 36" fill="none" stroke={color} strokeWidth={4.6} strokeLinecap="round" />
      </>
    ),
  };
}

const clipDefs: StickerDef[] = [
  paperClip('clip-silver', 'Silver clip', '#A9AEB2'),
  paperClip('clip-gold', 'Gold clip', '#C99A45'),
  paperClip('clip-rose', 'Rose clip', '#C98583'),
  {
    id: 'clip-pin',
    label: 'Push pin',
    category: 'clips',
    type: 'sticker',
    vw: 60,
    vh: 80,
    width: 80,
    tintable: true,
    art: ({ tint }) => (
      <>
        <Ellipse cx={34} cy={68} rx={9} ry={3} fill="#00000025" />
        <Path d="M30 40 L30 72" stroke="#8C9094" strokeWidth={3} strokeLinecap="round" />
        <Rect x={16} y={34} width={28} height={7} rx={3} fill={tint ?? '#B5605E'} />
        <Path d="M20 34 C20 14 40 14 40 34Z" fill={tint ?? '#C98583'} />
        <Path d="M25 30 C25 22 30 19 33 19" stroke="#FFF8EC" strokeWidth={3} fill="none" strokeLinecap="round" opacity={0.6} />
      </>
    ),
  },
  {
    id: 'clip-corner',
    label: 'Photo corner',
    category: 'clips',
    type: 'sticker',
    vw: 80,
    vh: 80,
    width: 110,
    tintable: true,
    art: ({ tint }) => (
      <>
        <Path d="M4 4 L76 4 L4 76Z" fill="#00000020" transform="translate(2 2.5)" />
        <Path d="M4 4 L76 4 L4 76Z" fill={tint ?? '#8B6B52'} />
        <Path d="M12 12 L52 12 L12 52Z" fill="#FFFFFF" opacity={0.12} />
      </>
    ),
  },
  {
    id: 'clip-tape-corner',
    label: 'Tape piece',
    category: 'clips',
    type: 'sticker',
    vw: 100,
    vh: 38,
    width: 170,
    tintable: true,
    art: ({ tint }) => <Path d={zig(100, 38, 4)} fill={tint ?? '#F3E3B3'} opacity={0.78} />,
  },
];

/* --------------------------------- labels ----------------------------- */

const label = (id: string, value: string, bg: string, fg: string, shape: 'pill' | 'tag' | 'ticket', width = 330): StickerDef => ({
  id,
  label: value,
  category: 'labels',
  type: 'sticker',
  vw: 330,
  vh: 100,
  width,
  text: { value, bg, fg, shape },
});

const labelDefs: StickerDef[] = [
  label('label-memories', 'memories', '#C98583', '#FFF8EC', 'pill'),
  label('label-good-day', 'a good day', '#F3E3B3', '#80634F', 'tag'),
  label('label-xoxo', 'xoxo', '#F4DCD6', '#B5605E', 'pill', 260),
  label('label-sweet', 'sweet moments', '#DCE0CB', '#5E6248', 'ticket'),
  label('label-hello', 'hello, you', '#FFF8EC', '#80634F', 'tag'),
  label('label-forever', 'keep this forever', '#D6E2E6', '#4E6A75', 'ticket', 380),
];

/* --------------------------------- catalog ---------------------------- */

export const stickerCatalog: StickerDef[] = [
  ...washiDefs,
  ...flowerDefs,
  ...heartsDefs,
  ...butterflyDefs,
  ...stampDefs,
  ...stickerDefs,
  ...doodleDefs,
  ...clipDefs,
  ...labelDefs,
];

const byId = new Map(stickerCatalog.map((s) => [s.id, s]));
export const stickerById = (id?: string) => (id ? byId.get(id) : undefined);

/** Default element size for a catalog item. */
export function stickerSize(def: StickerDef) {
  const height = def.text ? def.width * 0.3 : (def.width * def.vh) / def.vw;
  return { width: def.width, height };
}

function StickerArtBase({ id, tint, width, height }: { id?: string; tint?: string; width: number; height: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const def = stickerById(id);
  if (!def) return null;
  if (def.text) {
    const { value, bg, fg, shape } = def.text;
    const radius = shape === 'pill' ? height / 2 : shape === 'tag' ? height * 0.14 : height * 0.08;
    return (
      <View
        style={[
          StyleSheet.absoluteFill,
          styles.label,
          {
            backgroundColor: bg,
            borderRadius: radius,
            borderWidth: shape === 'ticket' ? Math.max(1.5, height * 0.03) : 0,
            borderColor: fg,
            borderStyle: shape === 'ticket' ? 'dashed' : 'solid',
          },
        ]}>
        {shape === 'tag' ? (
          <View style={{ position: 'absolute', left: height * 0.18, width: height * 0.16, height: height * 0.16, borderRadius: height * 0.08, backgroundColor: '#00000030' }} />
        ) : null}
        <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: fonts.hand, fontSize: height * 0.52, color: fg, paddingHorizontal: height * 0.3 }}>
          {value}
        </Text>
      </View>
    );
  }
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${def.vw} ${def.vh}`}>
      {def.art?.({ uid, tint })}
    </Svg>
  );
}

export const StickerArt = memo(StickerArtBase);

const styles = StyleSheet.create({
  label: { alignItems: 'center', justifyContent: 'center' },
});
