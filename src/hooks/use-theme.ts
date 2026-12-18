import { Colors, type Palette } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useAppStore } from '@/lib/store';

export function useThemeName(): 'light' | 'dark' {
  const { settings } = useAppStore();
  const system = useColorScheme();
  if (settings.theme === 'system') return system === 'dark' ? 'dark' : 'light';
  return settings.theme;
}

export function useTheme(): Palette {
  return Colors[useThemeName()];
}
