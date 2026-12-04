import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { fonts, radius, shadow } from '@/constants/theme';
import { useTheme } from '@/context/app';

import { Txt } from './Txt';

type ButtonVariant = 'primary' | 'soft' | 'ghost' | 'danger' | 'olive';

export function Button({
  label,
  onPress,
  icon: Icon,
  variant = 'primary',
  small,
  loading,
  disabled,
  style,
  full,
}: {
  label: string;
  onPress?: () => void;
  icon?: LucideIcon;
  variant?: ButtonVariant;
  small?: boolean;
  loading?: boolean;
  disabled?: boolean;
  full?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const palette = {
    primary: { bg: t.accent, fg: t.accentInk, border: 'transparent' },
    soft: { bg: t.accentSoft, fg: t.ink, border: 'transparent' },
    olive: { bg: t.oliveSoft, fg: t.ink, border: 'transparent' },
    ghost: { bg: 'transparent', fg: t.inkSoft, border: t.line },
    danger: { bg: 'transparent', fg: t.danger, border: t.danger },
  }[variant];
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!off }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        full && { alignSelf: 'stretch' },
        { backgroundColor: palette.bg, borderColor: palette.border, opacity: off ? 0.55 : pressed ? 0.85 : 1 },
        variant === 'primary' && shadow,
        style,
      ]}>
      {loading ? <ActivityIndicator size="small" color={palette.fg} /> : Icon ? <Icon size={small ? 16 : 19} color={palette.fg} /> : null}
      <Txt v="bodyStrong" style={{ color: palette.fg, fontFamily: fonts.sansBold, fontSize: small ? 13 : 15 }}>
        {label}
      </Txt>
    </Pressable>
  );
}

export function IconButton({
  icon: Icon,
  onPress,
  label,
  size = 42,
  tone = 'surface',
  active,
  disabled,
  style,
}: {
  icon: LucideIcon;
  onPress?: () => void;
  label: string;
  size?: number;
  tone?: 'surface' | 'accent' | 'plain';
  active?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const bg = tone === 'accent' ? t.accent : tone === 'plain' ? 'transparent' : active ? t.accentSoft : t.surface;
  const fg = tone === 'accent' ? t.accentInk : t.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      hitSlop={6}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
        },
        tone === 'surface' && shadow,
        style,
      ]}>
      <Icon size={size * 0.48} color={fg} />
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  icon: Icon,
  leading,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: LucideIcon;
  leading?: string;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? t.accent : t.surface,
          borderColor: selected ? t.accent : t.line,
          opacity: pressed ? 0.85 : 1,
        },
      ]}>
      {leading ? <Txt style={{ fontSize: 14 }}>{leading}</Txt> : null}
      {Icon ? <Icon size={14} color={selected ? t.accentInk : t.inkSoft} /> : null}
      <Txt v="label" style={{ color: selected ? t.accentInk : t.ink }}>
        {label}
      </Txt>
    </Pressable>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.line }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 22,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    minHeight: 48,
  },
  buttonSmall: { paddingVertical: 8, paddingHorizontal: 14, minHeight: 36 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    minHeight: 38,
  },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: 16 },
});
