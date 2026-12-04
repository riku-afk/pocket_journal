import { Platform } from 'react-native';

/** Fixed scrapbook palette. Used by the canvas so designs never change with the app theme. */
export const palette = {
  paperCream: '#F7EBDD',
  warmBeige: '#EAD7C0',
  dustyPink: '#DDA6A0',
  mutedRose: '#C98583',
  softBrown: '#80634F',
  oliveGreen: '#92947A',
  darkText: '#4E4037',
  white: '#FFFDF8',
  kraft: '#C9A57F',
  blush: '#F4DCD6',
  sage: '#DCE0CB',
  butter: '#F3E3B3',
  sky: '#D6E2E6',
  lavender: '#E3D8E6',
} as const;

export type AppThemeId = 'cream' | 'rose' | 'olive';

export interface AppTheme {
  id: AppThemeId;
  name: string;
  /** Screen background */
  bg: string;
  /** Slightly darker paper for sections */
  bgDeep: string;
  /** Card / sheet surface */
  surface: string;
  ink: string;
  inkSoft: string;
  inkFaint: string;
  accent: string;
  accentSoft: string;
  accentInk: string;
  olive: string;
  oliveSoft: string;
  line: string;
  danger: string;
}

export const themes: Record<AppThemeId, AppTheme> = {
  cream: {
    id: 'cream',
    name: 'Cream Paper',
    bg: '#F7EBDD',
    bgDeep: '#EAD7C0',
    surface: '#FFFAF1',
    ink: '#4E4037',
    inkSoft: '#80634F',
    inkFaint: '#A8917F',
    accent: '#C98583',
    accentSoft: '#F1D3CE',
    accentInk: '#FFFAF1',
    olive: '#92947A',
    oliveSoft: '#DDE0CC',
    line: '#DCC8AF',
    danger: '#B4584F',
  },
  rose: {
    id: 'rose',
    name: 'Dusty Rose',
    bg: '#F6E4E0',
    bgDeep: '#EBCBC5',
    surface: '#FFF6F3',
    ink: '#4E3A38',
    inkSoft: '#7C5654',
    inkFaint: '#A98986',
    accent: '#B96F72',
    accentSoft: '#F0CFCC',
    accentInk: '#FFF6F3',
    olive: '#8E9378',
    oliveSoft: '#E1E3D0',
    line: '#E1BDB7',
    danger: '#A94840',
  },
  olive: {
    id: 'olive',
    name: 'Faded Olive',
    bg: '#EEEBDA',
    bgDeep: '#DAD8BE',
    surface: '#FBF9EE',
    ink: '#3F4235',
    inkSoft: '#6B6E56',
    inkFaint: '#97997F',
    accent: '#7F8566',
    accentSoft: '#DCDFC8',
    accentInk: '#FBF9EE',
    olive: '#C98583',
    oliveSoft: '#F1D6D2',
    line: '#CFCDB0',
    danger: '#A9504A',
  },
};

export const fonts = {
  /** UI sans-serif */
  sans: 'Nunito_400Regular',
  sansMedium: 'Nunito_600SemiBold',
  sansBold: 'Nunito_800ExtraBold',
  /** Serif for headings */
  serif: 'Lora_500Medium',
  serifItalic: 'Lora_400Regular_Italic',
  serifBold: 'Lora_700Bold',
  /** Handwriting */
  hand: 'Caveat_500Medium',
  handBold: 'Caveat_700Bold',
  /** Typewriter */
  type: 'SpecialElite_400Regular',
} as const;

/** Fonts the user can choose in the scrapbook editor. */
export const editorFonts: { id: string; label: string; family: string }[] = [
  { id: 'hand', label: 'Handwritten', family: fonts.hand },
  { id: 'handBold', label: 'Marker', family: fonts.handBold },
  { id: 'serif', label: 'Serif', family: fonts.serif },
  { id: 'serifItalic', label: 'Italic', family: fonts.serifItalic },
  { id: 'type', label: 'Typewriter', family: fonts.type },
  { id: 'sans', label: 'Clean', family: fonts.sansMedium },
];

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 14, lg: 20, xl: 28, pill: 999 } as const;

export const shadow = Platform.select({
  ios: {
    shadowColor: '#5B4333',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
  },
  default: { elevation: 3 },
})!;

export const moods = [
  { id: 'cozy', label: 'Cozy', emoji: '🧸' },
  { id: 'happy', label: 'Happy', emoji: '🌼' },
  { id: 'calm', label: 'Calm', emoji: '🍃' },
  { id: 'grateful', label: 'Grateful', emoji: '💌' },
  { id: 'nostalgic', label: 'Nostalgic', emoji: '📼' },
  { id: 'excited', label: 'Excited', emoji: '✨' },
  { id: 'tired', label: 'Tired', emoji: '🌙' },
  { id: 'blue', label: 'Blue', emoji: '🌧️' },
] as const;

export type MoodId = (typeof moods)[number]['id'];

export function moodById(id: string | null | undefined) {
  return moods.find((m) => m.id === id) ?? null;
}

/** Bottom space so content clears the floating tab bar. */
export const TAB_BAR_SPACE = 104;
