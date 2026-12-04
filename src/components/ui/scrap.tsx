import { Image } from 'expo-image';
import { ImageOff } from 'lucide-react-native';
import { memo, useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { fonts, shadow } from '@/constants/theme';
import { useTheme } from '@/context/app';
import type { Memory } from '@/db/memories';
import { formatDayLabel } from '@/lib/dates';
import { toUri } from '@/lib/files';
import { seeded } from '@/scrapbook/papers';
import { StickerArt } from '@/scrapbook/stickers';

import { Txt } from './Txt';

/** A stored photo with a graceful fallback if the file was deleted or never loads. */
export const MemoryPhoto = memo(function MemoryPhoto({
  path,
  style,
  contentFit = 'cover',
}: {
  path: string | null | undefined;
  style?: StyleProp<ViewStyle>;
  contentFit?: 'cover' | 'contain';
}) {
  const t = useTheme();
  const uri = toUri(path);
  const [failedUri, setFailedUri] = useState<string | null>(null);
  if (!uri || failedUri === uri) {
    return (
      <View style={[{ backgroundColor: t.bgDeep, alignItems: 'center', justifyContent: 'center' }, style]} accessibilityLabel="Photo unavailable">
        <ImageOff size={22} color={t.inkFaint} />
        <Txt v="small" tone="faint" style={{ marginTop: 4 }}>
          photo missing
        </Txt>
      </View>
    );
  }
  return <Image source={{ uri }} contentFit={contentFit} transition={150} onError={() => setFailedUri(uri)} style={style as never} />;
});

export function Tape({
  color = 'rgba(221,166,160,0.8)',
  width = 74,
  rotate = -4,
  style,
}: {
  color?: string;
  width?: number;
  rotate?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      pointerEvents="none"
      style={[
        { position: 'absolute', width, height: width * 0.3, backgroundColor: color, transform: [{ rotate: `${rotate}deg` }] },
        style,
      ]}
    />
  );
}

/** Photo-album polaroid used in grids and lists. */
export const PolaroidCard = memo(function PolaroidCard({
  memory,
  width,
  rotate = 0,
  onPress,
  tape,
}: {
  memory: Memory;
  width: number;
  rotate?: number;
  onPress?: () => void;
  tape?: string;
}) {
  const t = useTheme();
  const inner = width - 16;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${memory.title || 'Untitled memory'}, ${formatDayLabel(memory.memoryDate)}`}
      onPress={onPress}
      style={({ pressed }) => [
        {
          width,
          padding: 8,
          paddingBottom: 10,
          backgroundColor: '#FFFDF8',
          borderRadius: 4,
          transform: [{ rotate: `${rotate}deg` }, { scale: pressed ? 0.98 : 1 }],
        },
        shadow,
      ]}>
      <MemoryPhoto path={memory.photoUri} style={{ width: inner, height: inner * 1.05, borderRadius: 2 }} />
      <View style={{ paddingTop: 8, paddingHorizontal: 2, minHeight: 42 }}>
        <Txt numberOfLines={1} style={{ fontFamily: fonts.hand, fontSize: 21, lineHeight: 24, color: '#4E4037' }}>
          {memory.title || 'Untitled'}
        </Txt>
        <Txt v="kicker" style={{ color: t.inkFaint, fontSize: 10 }}>
          {formatDayLabel(memory.memoryDate)}
        </Txt>
      </View>
      {tape ? <Tape color={tape} style={{ top: -10, alignSelf: 'center' }} rotate={rotate * -1 - 3} /> : null}
    </Pressable>
  );
});

const TORN_EDGE = (() => {
  const r = seeded(13);
  const pts: string[] = [];
  for (let x = 0; x <= 400; x += 10) pts.push(`${x} ${212 + (r() - 0.5) * 16}`);
  return pts;
})();

/** The decorative scrapbook backdrop used on Home only. Drawn in code (no image asset needed). */
export function HomeBackdrop() {
  const t = useTheme();
  const paper = `M0 0 H400 V${TORN_EDGE[TORN_EDGE.length - 1].split(' ')[1]} L${[...TORN_EDGE].reverse().join(' L')} Z`;
  const shadowPath = `M0 6 H400 V${Number(TORN_EDGE[TORN_EDGE.length - 1].split(' ')[1]) + 6} L${[...TORN_EDGE]
    .reverse()
    .map((p) => {
      const [x, y] = p.split(' ');
      return `${x} ${Number(y) + 6}`;
    })
    .join(' L')} Z`;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 240 }} width="100%" height={240} viewBox="0 0 400 240" preserveAspectRatio="none">
        <Path d={shadowPath} fill="#5B4333" opacity={0.12} />
        <Path d={paper} fill={t.bgDeep} />
      </Svg>
      <View style={{ position: 'absolute', top: 36, right: -26, width: 130, height: 200, transform: [{ rotate: '14deg' }], opacity: 0.9 }}>
        <StickerArt id="flower-wild" width={130} height={200} />
      </View>
      <View style={{ position: 'absolute', top: 12, left: -18, width: 70, height: 150, transform: [{ rotate: '-20deg' }], opacity: 0.8 }}>
        <StickerArt id="flower-lavender" width={70} height={150} />
      </View>
      <View style={{ position: 'absolute', top: 168, left: 40, width: 150, height: 42, transform: [{ rotate: '-3deg' }] }}>
        <StickerArt id="washi-rose-dots" width={150} height={42} />
      </View>
    </View>
  );
}
