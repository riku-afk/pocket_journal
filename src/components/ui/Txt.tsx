import { Text, type TextProps, type TextStyle } from 'react-native';

import { fonts } from '@/constants/theme';
import { useTheme } from '@/context/app';

export type TxtVariant = 'display' | 'hand' | 'handBig' | 'title' | 'body' | 'bodyStrong' | 'small' | 'kicker' | 'label';

const variants: Record<TxtVariant, TextStyle> = {
  display: { fontFamily: fonts.serif, fontSize: 30, lineHeight: 38 },
  hand: { fontFamily: fonts.hand, fontSize: 26, lineHeight: 30 },
  handBig: { fontFamily: fonts.handBold, fontSize: 40, lineHeight: 44 },
  title: { fontFamily: fonts.serifBold, fontSize: 19, lineHeight: 25 },
  body: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.sansMedium, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 18 },
  kicker: { fontFamily: fonts.sansBold, fontSize: 11, lineHeight: 15, letterSpacing: 1.6, textTransform: 'uppercase' },
  label: { fontFamily: fonts.sansMedium, fontSize: 13, lineHeight: 17 },
};

interface Props extends TextProps {
  v?: TxtVariant;
  /** 'ink' (default), 'soft', 'faint', 'accent', 'olive', 'inverse', or any color string */
  tone?: 'ink' | 'soft' | 'faint' | 'accent' | 'olive' | 'inverse' | 'danger' | (string & {});
}

export function Txt({ v = 'body', tone = 'ink', style, ...rest }: Props) {
  const t = useTheme();
  const color =
    tone === 'ink'
      ? t.ink
      : tone === 'soft'
        ? t.inkSoft
        : tone === 'faint'
          ? t.inkFaint
          : tone === 'accent'
            ? t.accent
            : tone === 'olive'
              ? t.olive
              : tone === 'inverse'
                ? t.accentInk
                : tone === 'danger'
                  ? t.danger
                  : tone;
  return <Text {...rest} style={[variants[v], { color }, style]} />;
}
