/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#13161B',
    textSecondary: '#59616E',
    textMuted: '#8A919D',
    background: '#F5F6F8',
    surface: '#FFFFFF',
    surfaceAlt: '#EEF0F3',
    backgroundElement: '#EEF0F3',
    backgroundSelected: '#E4E7FF',
    border: '#E2E5EA',
    primary: '#4446D8',
    primarySoft: '#ECEDFF',
    onPrimary: '#FFFFFF',
    success: '#13805B',
    successSoft: '#E6F5EE',
    error: '#C23A3A',
    errorSoft: '#FCECEC',
    warning: '#A86200',
    warningSoft: '#FFF3DE',
  },
  dark: {
    text: '#EDF0F4',
    textSecondary: '#A4ACB8',
    textMuted: '#6E7685',
    background: '#0E1015',
    surface: '#171A21',
    surfaceAlt: '#20242D',
    backgroundElement: '#20242D',
    backgroundSelected: '#2A2E55',
    border: '#272C36',
    primary: '#8F92FF',
    primarySoft: '#23264A',
    onPrimary: '#0E1015',
    success: '#4DC48D',
    successSoft: '#14291F',
    error: '#F17575',
    errorSoft: '#2F191A',
    warning: '#EFB24E',
    warningSoft: '#2D2415',
  },
} as const;

export type Palette = { [K in keyof typeof Colors.light]: string };

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
