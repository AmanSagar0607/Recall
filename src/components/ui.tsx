import { router } from 'expo-router';
import { Button } from 'panelui-native/components/button';
import { ChevronLeftIcon } from 'panelui-native/icons';
import { Text } from 'panelui-native/primitives/text';
import type { ReactNode } from 'react';
import { Alert, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

/** Raw theme colours, for the few props that need a colour string instead of a className. */
export function useColors() {
  const [foreground, muted, primary, onPrimary, success, destructive, warning, border, background, surface] = useCSSVariable([
    '--color-foreground',
    '--color-muted-foreground',
    '--color-primary',
    '--color-primary-foreground',
    '--color-success',
    '--color-destructive',
    '--color-warning',
    '--color-border',
    '--color-background',
    '--color-surface',
  ]) as (string | undefined)[];
  return {
    foreground: foreground ?? '#111',
    muted: muted ?? '#777',
    primary: primary ?? '#4446d8',
    onPrimary: onPrimary ?? '#fff',
    success: success ?? '#13805b',
    destructive: destructive ?? '#c23a3a',
    warning: warning ?? '#a86200',
    border: border ?? '#e2e5ea',
    background: background ?? '#fff',
    surface: surface ?? '#fbfaf8',
  };
}

type ScreenProps = {
  title?: string;
  subtitle?: string;
  back?: boolean;
  right?: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
  /** Letter-spaced title, for the app name on the home screen. */
  wordmark?: boolean;
  /** Adds bottom padding so content clears the floating tab bar. */
  tabbed?: boolean;
  children: ReactNode;
};

/** Mobile screen shell: safe-area header, scrolling body, optional sticky footer. */
export function Screen({ title, subtitle, back, right, footer, scroll = true, wordmark, tabbed, children }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const body = <View className="w-full max-w-[720px] gap-4 self-center px-5 pb-8 pt-2">{children}</View>;
  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      {(title || back || right) && (
        <View className="min-h-14 w-full max-w-[740px] flex-row items-center gap-2 self-center px-3">
          {back ? (
            <Button
              variant="ghost"
              size="icon"
              accessibilityLabel="Go back"
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
              <ChevronLeftIcon size={22} />
            </Button>
          ) : (
            <View className="w-2" />
          )}
          <View className={back ? 'flex-1' : 'flex-1 gap-1 py-3'}>
            {title ? (
              <Text size={back ? 'lg' : '2xl'} weight="bold" numberOfLines={1} accessibilityRole="header" className={wordmark ? 'tracking-[0.14em]' : undefined}>
                {title}
              </Text>
            ) : null}
            {subtitle ? (
              <Text size="sm" muted numberOfLines={1}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          {right}
        </View>
      )}
      {scroll ? (
        <ScrollView className="flex-1" contentContainerStyle={{ flexGrow: 1, paddingBottom: tabbed && Platform.OS !== 'web' ? 64 + insets.bottom + 16 : 0 }} keyboardShouldPersistTaps="handled">
          {body}
        </ScrollView>
      ) : (
        <View className="flex-1">{children}</View>
      )}
      {footer ? (
        <View className="border-t border-border bg-background px-5 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
          {footer}
        </View>
      ) : null}
    </View>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <View className="mt-2 flex-row items-center justify-between">
      <Text size="xs" weight="semibold" muted className="uppercase tracking-widest">
        {children}
      </Text>
      {action}
    </View>
  );
}

export function Stat({ value, label, tone }: { value: ReactNode; label: string; tone?: 'success' | 'destructive' | 'warning' | 'primary' }) {
  const color = tone === 'success' ? 'text-success' : tone === 'destructive' ? 'text-destructive' : tone === 'warning' ? 'text-warning' : tone === 'primary' ? 'text-primary' : '';
  return (
    <View className="min-w-[30%] flex-1 gap-0.5 rounded-xl border border-border bg-card p-3">
      <Text size="xl" weight="bold" className={color}>
        {value}
      </Text>
      <Text size="xs" muted>
        {label}
      </Text>
    </View>
  );
}

/** Yes/no confirmation that works on Android (Alert) and in the web preview (window.confirm). */
export function confirmAsync(title: string, message: string, confirmLabel = 'OK', destructive = false): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: confirmLabel, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ]),
  );
}

export function relativeDate(iso: string) {
  const date = new Date(iso);
  const days = Math.floor((Date.now() - date.getTime()) / 86400000);
  if (days <= 0) return `Today, ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return date.toLocaleDateString();
}
