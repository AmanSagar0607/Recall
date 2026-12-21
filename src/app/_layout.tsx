import '../global.css';

import { Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold, useFonts } from '@expo-google-fonts/geist';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { PanelUIProvider } from 'panelui-native/provider';
import { useTheme as usePanelTheme, useThemeMode } from 'panelui-native/theme';
import { Text } from 'panelui-native/primitives/text';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { FocusProvider } from '@/lib/focus-store';
import { AppStoreProvider, useAppStore } from '@/lib/store';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <PanelUIProvider>
      <AppStoreProvider>
        <ThemedNavigation />
      </AppStoreProvider>
    </PanelUIProvider>
  );
}

function ThemedNavigation() {
  const { ready, error, settings } = useAppStore();
  const [fontsLoaded, fontError] = useFonts({ Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold });
  const { setTheme } = usePanelTheme();
  const { mode } = useThemeMode();
  const [background, card, text, border, primary] = useCSSVariable([
    '--color-background',
    '--color-card',
    '--color-foreground',
    '--color-border',
    '--color-primary',
  ]) as (string | undefined)[];

  useEffect(() => {
    if (ready) setTheme(settings.theme);
  }, [ready, settings.theme, setTheme]);

  useEffect(() => {
    if (ready && (fontsLoaded || fontError)) SplashScreen.hideAsync();
  }, [ready, fontsLoaded, fontError]);

  if (!ready || !(fontsLoaded || fontError)) return null;
  if (error) {
    return (
      <View className="flex-1 items-center justify-center gap-2 bg-background p-8">
        <Text size="lg" weight="semibold">
          Local storage could not be opened
        </Text>
        <Text muted className="text-center">
          {error}
        </Text>
      </View>
    );
  }

  const base = mode === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <ThemeProvider
      value={{ ...base, dark: mode === 'dark', colors: { ...base.colors, background: background ?? base.colors.background, card: card ?? base.colors.card, text: text ?? base.colors.text, border: border ?? base.colors.border, primary: primary ?? base.colors.primary } }}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <FocusProvider>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: background } }}>
          <Stack.Protected guard={!settings.onboarded}>
            <Stack.Screen name="welcome" />
          </Stack.Protected>
          <Stack.Protected guard={settings.onboarded}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="import" options={{ presentation: 'modal' }} />
            <Stack.Screen name="focus" />
          </Stack.Protected>
        </Stack>
      </FocusProvider>
    </ThemeProvider>
  );
}
