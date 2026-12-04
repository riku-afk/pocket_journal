import type { Tabs } from 'expo-router/js-tabs';
import { Home, Images, Settings2, Sparkles, type LucideIcon } from 'lucide-react-native';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, shadow } from '@/constants/theme';
import { useTheme } from '@/context/app';

import { Txt } from './ui/Txt';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const ICONS: Record<string, { icon: LucideIcon; label: string }> = {
  index: { icon: Home, label: 'Home' },
  memories: { icon: Images, label: 'Memories' },
  studio: { icon: Sparkles, label: 'Studio' },
  settings: { icon: Settings2, label: 'Profile' },
};

/** Floating paper-tab bar: four sections, familiar layout. */
export function TabBar({ state, emitter, navigateToTab }: TabBarProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={[styles.bar, { backgroundColor: t.surface, borderColor: t.line }, shadow]}>
        {state.routes.map((route, index) => {
          const meta = ICONS[route.name];
          if (!meta) return null;
          const focused = state.index === index;
          const Icon = meta.icon;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={meta.label}
              accessibilityState={{ selected: focused }}
              onPress={() => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) navigateToTab(route.key);
              }}
              style={styles.item}>
              <View style={[styles.pill, focused && { backgroundColor: t.accentSoft }]}>
                <Icon size={21} color={focused ? t.accent : t.inkFaint} strokeWidth={focused ? 2.4 : 2} />
              </View>
              <Txt v="small" style={{ fontSize: 11, lineHeight: 14 }} tone={focused ? 'ink' : 'faint'}>
                {meta.label}
              </Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16 },
  bar: {
    flexDirection: 'row',
    borderRadius: radius.xl,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  item: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 2 },
  pill: { width: 52, height: 30, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
