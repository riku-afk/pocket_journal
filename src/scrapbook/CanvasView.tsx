import { Image } from 'expo-image';
import { memo, useCallback, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { G, Path, Rect } from 'react-native-svg';

import { editorFonts, fonts } from '@/constants/theme';
import { toUri } from '@/lib/files';

import { PaperBackground } from './papers';
import { sortedElements, type CanvasElement, type Design, type PhotoFrameId } from './schema';
import { Blossom, Leaf, scallopRect, StickerArt } from './stickers';

/* ------------------------------------------------------------------ */
/* Overlay borders                                                     */
/* ------------------------------------------------------------------ */

export const borderOptions = [
  { id: 'border-simple', label: 'Simple line' },
  { id: 'border-double', label: 'Double line' },
  { id: 'border-scallop', label: 'Scalloped' },
  { id: 'border-floral', label: 'Floral corners' },
  { id: 'border-film', label: 'Film edge' },
];

function CornerBouquet({ flip }: { flip: string }) {
  return (
    <G transform={flip}>
      <Leaf x={110} y={52} rot={-8} len={44} />
      <Leaf x={52} y={112} rot={80} len={44} fill="#A9AC90" />
      <Leaf x={92} y={94} rot={42} len={34} />
      <Blossom cx={70} cy={70} r={34} petal="#DDA6A0" center="#F3E3B3" />
      <Blossom cx={132} cy={42} r={20} petal="#F0D5A0" center="#C98583" />
      <Blossom cx={40} cy={134} r={20} petal="#E9C4BE" center="#92947A" />
    </G>
  );
}

function BorderArt({ id, w, h }: { id?: string; w: number; h: number }) {
  const common = { width: '100%' as const, height: '100%' as const, viewBox: `0 0 ${w} ${h}` };
  switch (id) {
    case 'border-double':
      return (
        <Svg {...common}>
          <Rect x={34} y={34} width={w - 68} height={h - 68} fill="none" stroke="#80634F" strokeWidth={6} opacity={0.75} />
          <Rect x={54} y={54} width={w - 108} height={h - 108} fill="none" stroke="#80634F" strokeWidth={2.4} opacity={0.75} />
        </Svg>
      );
    case 'border-scallop': {
      const inset = 50;
      const hole = scallopRect(w - inset * 2, h - inset * 2, 13, inset, inset);
      return (
        <Svg {...common}>
          <Path fillRule="evenodd" fill="#FFF8EC" d={`M0 0 H${w} V${h} H0 Z ${hole}`} />
        </Svg>
      );
    }
    case 'border-floral':
      return (
        <Svg {...common}>
          <Rect x={46} y={46} width={w - 92} height={h - 92} fill="none" stroke="#92947A" strokeWidth={3} opacity={0.55} strokeDasharray="2 12" strokeLinecap="round" />
          <CornerBouquet flip="translate(0 0)" />
          <CornerBouquet flip={`translate(${w} 0) scale(-1 1)`} />
          <CornerBouquet flip={`translate(0 ${h}) scale(1 -1)`} />
          <CornerBouquet flip={`translate(${w} ${h}) scale(-1 -1)`} />
        </Svg>
      );
    case 'border-film': {
      const holes = Math.floor(w / 54);
      return (
        <Svg {...common}>
          <Rect x={0} y={0} width={w} height={84} fill="#2B2420" />
          <Rect x={0} y={h - 84} width={w} height={84} fill="#2B2420" />
          {Array.from({ length: holes }, (_, i) => (
            <G key={i}>
              <Rect x={20 + i * 54} y={26} width={28} height={32} rx={6} fill="#F7EBDD" opacity={0.9} />
              <Rect x={20 + i * 54} y={h - 58} width={28} height={32} rx={6} fill="#F7EBDD" opacity={0.9} />
            </G>
          ))}
        </Svg>
      );
    }
    default:
      return (
        <Svg {...common}>
          <Rect x={40} y={40} width={w - 80} height={h - 80} rx={8} fill="none" stroke="#80634F" strokeWidth={4} opacity={0.7} />
        </Svg>
      );
  }
}

/* ------------------------------------------------------------------ */
/* Photos                                                              */
/* ------------------------------------------------------------------ */

/** Cheap layered shadow. Real elevation/shadow props are not captured reliably on Android. */
function SoftShadow({ w, h, radius, u }: { w: number; h: number; radius: number; u: number }) {
  return (
    <>
      {[
        { grow: 7, dy: 7, o: 0.05 },
        { grow: 4, dy: 5, o: 0.07 },
        { grow: 1.5, dy: 3, o: 0.1 },
      ].map((l, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: -l.grow * u,
            top: (l.dy - l.grow) * u,
            width: w + l.grow * 2 * u,
            height: h + l.grow * 2 * u,
            borderRadius: radius + l.grow * u,
            backgroundColor: `rgba(70,45,28,${l.o})`,
          }}
        />
      ))}
    </>
  );
}

interface FrameLayout {
  card: string | null;
  padL: number;
  padT: number;
  padR: number;
  padB: number;
  radius: number;
  innerRadius: number;
  circle?: boolean;
  arch?: boolean;
}

export function frameLayout(frame: PhotoFrameId, w: number, h: number): FrameLayout {
  const m = Math.min(w, h);
  switch (frame) {
    case 'classic':
      return { card: '#FFFDF8', padL: m * 0.04, padT: m * 0.04, padR: m * 0.04, padB: m * 0.04, radius: 2, innerRadius: 0 };
    case 'polaroid':
      return { card: '#FFFDF8', padL: w * 0.07, padT: w * 0.07, padR: w * 0.07, padB: w * 0.26, radius: 3, innerRadius: 0 };
    case 'rounded':
      return { card: '#FFFDF8', padL: m * 0.03, padT: m * 0.03, padR: m * 0.03, padB: m * 0.03, radius: m * 0.12, innerRadius: m * 0.09 };
    case 'circle':
      return { card: '#FFFDF8', padL: m * 0.03, padT: m * 0.03, padR: m * 0.03, padB: m * 0.03, radius: m / 2, innerRadius: m / 2, circle: true };
    case 'arch':
      return { card: '#FFFDF8', padL: w * 0.04, padT: w * 0.04, padR: w * 0.04, padB: w * 0.04, radius: w / 2, innerRadius: w / 2, arch: true };
    case 'film':
      return { card: '#2B2420', padL: w * 0.12, padT: w * 0.045, padR: w * 0.12, padB: w * 0.045, radius: 3, innerRadius: 0 };
    case 'taped':
      return { card: '#FFFDF8', padL: m * 0.035, padT: m * 0.035, padR: m * 0.035, padB: m * 0.035, radius: 2, innerRadius: 0 };
    default:
      return { card: null, padL: 0, padT: 0, padR: 0, padB: 0, radius: 0, innerRadius: 0 };
  }
}

function PhotoContent({
  el,
  s,
  mode,
  onSettled,
}: {
  el: CanvasElement;
  s: number;
  mode: 'edit' | 'export';
  onSettled?: (id: string) => void;
}) {
  const uri = toUri(el.assetUri);
  // Remember *which* file failed, so replacing a broken photo shows the new one.
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const failed = !!uri && failedUri === uri;
  const W = el.width * s;
  const H = el.height * s;
  const frame = el.style?.frame ?? 'none';
  const L = useMemo(() => frameLayout(frame, W, H), [frame, W, H]);
  const crop = el.style?.crop ?? { zoom: 1, x: 0, y: 0 };
  const holes = Math.max(3, Math.floor(H / (W * 0.085)));

  const handleSettled = useCallback(() => onSettled?.(el.id), [onSettled, el.id]);

  if (!uri && mode === 'export') return null;

  const innerW = W - L.padL - L.padR;
  const innerH = H - L.padT - L.padB;
  const maxPanX = ((crop.zoom - 1) / 2) * innerW;
  const maxPanY = ((crop.zoom - 1) / 2) * innerH;

  const innerRadius = L.arch
    ? { borderTopLeftRadius: innerW / 2, borderTopRightRadius: innerW / 2, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 }
    : { borderRadius: L.innerRadius };
  const cardRadius = L.arch
    ? { borderTopLeftRadius: W / 2, borderTopRightRadius: W / 2, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 }
    : { borderRadius: L.radius };

  return (
    <View style={{ width: W, height: H }}>
      {frame !== 'none' ? <SoftShadow w={W} h={H} radius={L.arch ? W / 2 : L.radius} u={s} /> : null}
      {L.card ? <View style={[StyleSheet.absoluteFill, { backgroundColor: L.card }, cardRadius]} /> : null}

      <View
        style={[
          { position: 'absolute', left: L.padL, top: L.padT, width: innerW, height: innerH, overflow: 'hidden', backgroundColor: '#E9DCCB' },
          innerRadius,
        ]}>
        {uri && !failed ? (
          <Image
            source={{ uri }}
            contentFit="cover"
            transition={0}
            onLoad={handleSettled}
            onError={() => {
              setFailedUri(uri);
              handleSettled();
            }}
            style={{
              width: innerW,
              height: innerH,
              transform: [{ translateX: crop.x * maxPanX }, { translateY: crop.y * maxPanY }, { scale: crop.zoom }],
            }}
          />
        ) : (
          <View style={styles.placeholder}>
            <Text style={{ fontFamily: fonts.hand, fontSize: Math.max(10, innerW * 0.09), color: '#8B7360' }}>
              {failed ? 'photo missing' : 'tap to add photo'}
            </Text>
          </View>
        )}
      </View>

      {frame === 'polaroid' && el.content ? (
        <View style={{ position: 'absolute', left: L.padL, right: L.padR, bottom: 0, height: L.padB, justifyContent: 'center' }}>
          <Text
            numberOfLines={2}
            style={{ fontFamily: fonts.hand, fontSize: W * 0.085, color: '#4E4037', textAlign: 'center', lineHeight: W * 0.095 }}>
            {el.content}
          </Text>
        </View>
      ) : null}

      {frame === 'film' ? (
        <Svg width={W} height={H} style={StyleSheet.absoluteFill} viewBox={`0 0 ${W} ${H}`}>
          {Array.from({ length: holes }, (_, i) => {
            const step = H / holes;
            return (
              <G key={i}>
                <Rect x={W * 0.035} y={i * step + step * 0.28} width={W * 0.05} height={step * 0.44} rx={W * 0.01} fill="#F7EBDD" opacity={0.92} />
                <Rect x={W - W * 0.085} y={i * step + step * 0.28} width={W * 0.05} height={step * 0.44} rx={W * 0.01} fill="#F7EBDD" opacity={0.92} />
              </G>
            );
          })}
        </Svg>
      ) : null}

      {frame === 'taped' ? (
        <>
          {[
            { left: -W * 0.07, rot: '-38deg' },
            { right: -W * 0.07, rot: '38deg' },
          ].map((t, i) => (
            <View
              key={i}
              style={{
                position: 'absolute',
                top: -H * 0.02,
                width: W * 0.34,
                height: W * 0.1,
                backgroundColor: i === 0 ? 'rgba(243,227,179,0.85)' : 'rgba(221,166,160,0.85)',
                transform: [{ rotate: t.rot }],
                ...(t.left !== undefined ? { left: t.left } : { right: t.right }),
              }}
            />
          ))}
        </>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Text                                                                */
/* ------------------------------------------------------------------ */

function TextContent({ el, s }: { el: CanvasElement; s: number }) {
  const st = el.style ?? {};
  const size = (st.fontSize ?? 64) * s;
  const family = editorFonts.find((f) => f.id === st.fontId)?.family ?? fonts.hand;
  const pad = st.fill ? size * 0.25 : 0;
  return (
    <View
      style={{
        width: el.width * s,
        height: el.height * s,
        backgroundColor: st.fill ?? 'transparent',
        borderRadius: st.fill ? size * 0.3 : 0,
        padding: pad,
      }}>
      <Text
        style={{
          fontFamily: family,
          fontSize: size,
          lineHeight: size * 1.22,
          color: st.color ?? '#4E4037',
          textAlign: st.align ?? 'left',
          letterSpacing: (st.letterSpacing ?? 0) * s,
        }}>
        {el.content}
      </Text>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Element + frame                                                     */
/* ------------------------------------------------------------------ */

export function ElementContent({
  el,
  s,
  mode,
  onSettled,
}: {
  el: CanvasElement;
  s: number;
  mode: 'edit' | 'export';
  onSettled?: (id: string) => void;
}): ReactNode {
  switch (el.type) {
    case 'photo':
      return <PhotoContent el={el} s={s} mode={mode} onSettled={onSettled} />;
    case 'text':
      return <TextContent el={el} s={s} />;
    case 'sticker':
    case 'decoration':
      return <StickerArt id={el.assetUri} tint={el.style?.tint} width={el.width * s} height={el.height * s} />;
    case 'frame':
      return (
        <View style={{ width: el.width * s, height: el.height * s }} pointerEvents="none">
          <BorderArt id={el.assetUri} w={el.width} h={el.height} />
        </View>
      );
    default:
      return null;
  }
}

/** Absolutely positions an element with its rotation / scale. Border overlays never take touches. */
export const ElementBox = memo(function ElementBox({ el, s, children }: { el: CanvasElement; s: number; children: ReactNode }) {
  return (
    <View
      collapsable={false}
      pointerEvents={el.type === 'frame' ? 'none' : 'auto'}
      style={{
        position: 'absolute',
        left: el.x * s,
        top: el.y * s,
        width: el.width * s,
        height: el.height * s,
        transform: [{ rotate: `${el.rotation}deg` }, { scale: el.scale }],
      }}>
      {children}
    </View>
  );
});

export interface DesignFrameProps {
  design: Design;
  /** Frame (output) size in the same units as the design: for exports this is the pixel size. */
  frameW: number;
  frameH: number;
  /** Device-independent pixels per frame unit. */
  pxPerUnit: number;
  mode: 'edit' | 'export';
  onSettled?: (id: string) => void;
  /** Editor hook: render an element yourself (e.g. wrapped with gesture handlers). `s` is px per design unit. */
  renderElement?: (el: CanvasElement, s: number) => ReactNode;
}

/**
 * Renders a design into a frame of any size. The design is fit (contain) into the frame and
 * the paper background fills the whole frame, so non-matching export aspect ratios still look
 * intentional. Used identically by the editor, the preview and the exporter.
 */
export function DesignFrame({ design, frameW, frameH, pxPerUnit, mode, onSettled, renderElement }: DesignFrameProps) {
  const k = Math.min(frameW / design.width, frameH / design.height);
  const s = pxPerUnit * k;
  const ox = ((frameW - design.width * k) / 2) * pxPerUnit;
  const oy = ((frameH - design.height * k) / 2) * pxPerUnit;
  const bg = design.elements.find((e) => e.type === 'background');
  const rest = useMemo(() => sortedElements(design.elements).filter((e) => e.type !== 'background'), [design.elements]);

  return (
    <View
      collapsable={false}
      style={{ width: frameW * pxPerUnit, height: frameH * pxPerUnit, overflow: 'hidden', backgroundColor: '#F7EBDD' }}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <PaperBackground paper={bg?.style?.paper} width={frameW} height={frameH} />
      </View>
      <View
        collapsable={false}
        style={{ position: 'absolute', left: ox, top: oy, width: design.width * s, height: design.height * s, overflow: 'hidden' }}>
        {rest.map((el) =>
          renderElement ? (
            renderElement(el, s)
          ) : (
            <ElementBox key={el.id} el={el} s={s}>
              <ElementContent el={el} s={s} mode={mode} onSettled={onSettled} />
            </ElementBox>
          ),
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});

