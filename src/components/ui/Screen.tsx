import { useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { memo, useMemo, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type RefreshControlProps, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TAB_BAR_SPACE } from '@/constants/theme';
import { useTheme } from '@/context/app';
import { seeded } from '@/scrapbook/papers';

import { IconButton } from './controls';
import { Txt } from './Txt';

/** Very subtle paper grain for content-heavy screens (the full scrapbook backdrop is Home-only). */
export const PaperTexture = memo(function PaperTexture() {
  const t = useTheme();
  const dots = useMemo(() => {
    const r = seeded(42);
    return Array.from({ length: 70 }, () => ({ x: r() * 100, y: r() * 100, r: 0.12 + r() * 0.28, o: 0.06 + r() * 0.1 }));
  }, []);
  return (
    <Svg style={StyleSheet.absoluteFill} viewBox="0 0 100 100" preserveAspectRatio="none" pointerEvents="none">
      {dots.map((d, i) => (
        <Circle key={i} cx={d.x} cy={d.y} r={d.r} fill={t.inkSoft} opacity={d.o} />
      ))}
    </Svg>
  );
});

export function Screen({
  children,
  scroll = true,
  tabs,
  header,
  contentStyle,
  refreshControl,
  keyboard,
  backdrop,
}: {
  children: ReactNode;
  scroll?: boolean;
  /** Reserve room for the floating tab bar. */
  tabs?: boolean;
  header?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  keyboard?: boolean;
  /** Extra decoration drawn behind the content (Home only). */
  backdrop?: ReactNode;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const bottom = (tabs ? TAB_BAR_SPACE : 24) + (tabs ? 0 : insets.bottom);
  return (
    <View style={[styles.flex, { backgroundColor: t.bg }]}>
      <PaperTexture />
      {backdrop}
      <View style={[styles.flex, { paddingTop: insets.top }]}>
        {header}
        {scroll ? (
          <ScrollView
            style={styles.flex}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets={keyboard}
            refreshControl={refreshControl}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[{ paddingHorizontal: 20, paddingBottom: bottom }, contentStyle]}>
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.flex, contentStyle]}>{children}</View>
        )}
      </View>
    </View>
  );
}

/** Title block used at the top of tab screens and pushed screens. */
export function ScreenHeader({
  kicker,
  title,
  back,
  right,
}: {
  kicker?: string;
  title: string;
  back?: boolean;
  right?: ReactNode;
}) {
  const router = useRouter();
  return (
    <View style={styles.header}>
      {back ? <IconButton icon={ChevronLeft} label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} /> : null}
      <View style={styles.flex}>
        {kicker ? (
          <Txt v="kicker" tone="faint">
            {kicker}
          </Txt>
        ) : null}
        <Txt v="display" numberOfLines={1} accessibilityRole="header">
          {title}
        </Txt>
      </View>
      {right}
    </View>
  );
}

export function SectionTitle({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <View style={styles.section}>
      <Txt v="handBig" tone="soft" style={{ fontSize: 32, lineHeight: 36 }} accessibilityRole="header">
        {title}
      </Txt>
      {action}
    </View>
  );
}

export function EmptyState({
  title,
  body,
  action,
  art,
}: {
  title: string;
  body: string;
  action?: ReactNode;
  art?: ReactNode;
}) {
  return (
    <View style={styles.empty}>
      {art}
      <Txt v="handBig" tone="soft" style={{ textAlign: 'center' }}>
        {title}
      </Txt>
      <Txt v="body" tone="soft" style={{ textAlign: 'center', maxWidth: 280 }}>
        {body}
      </Txt>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 14 },
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 22, marginBottom: 10 },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 36, paddingHorizontal: 20 },
});
