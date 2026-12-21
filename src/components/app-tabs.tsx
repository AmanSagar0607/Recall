import { BlurTargetView, BlurView } from 'expo-blur';
import { Tabs, router, usePathname } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Text } from 'panelui-native/primitives/text';
import { useRef, type ComponentRef, type RefObject } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { accentSoft, accentText, glass } from '@/constants/tokens';
import { useThemeName } from '@/hooks/use-theme';
import { useColors } from '@/components/ui';

export const TAB_BAR_HEIGHT = 64;

const TABS = [
  { href: '/', label: 'Home', android: 'home', ios: 'house' },
  { href: '/library', label: 'Library', android: 'library_books', ios: 'books.vertical' },
  { href: '/history', label: 'History', android: 'history', ios: 'clock' },
  { href: '/settings', label: 'Settings', android: 'settings', ios: 'gearshape' },
] as const;

/**
 * Tabs with a frosted bar. The screens live inside a BlurTargetView and the bar is its sibling,
 * which is the structure Android's blur needs. The bar itself is drawn by FrostedTabBar.
 */
export default function AppTabs() {
  const target = useRef<ComponentRef<typeof BlurTargetView>>(null);
  return (
    <View style={{ flex: 1 }}>
      <BlurTargetView ref={target} style={{ flex: 1 }}>
        <Tabs tabBar={() => null} screenOptions={{ headerShown: false }}>
          <Tabs.Screen name="index" />
          <Tabs.Screen name="library" />
          <Tabs.Screen name="history" />
          <Tabs.Screen name="settings" />
        </Tabs>
      </BlurTargetView>
      <FrostedTabBar target={target} />
    </View>
  );
}

function FrostedTabBar({ target }: { target: RefObject<ComponentRef<typeof BlurTargetView> | null> }) {
  const insets = useSafeAreaInsets();
  const theme = useThemeName();
  const colors = useColors();
  const pathname = usePathname();
  const active = TABS.find((t) => (t.href === '/' ? pathname === '/' : pathname.startsWith(t.href))) ?? TABS[0];
  const tint = accentText[theme];

  return (
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: TAB_BAR_HEIGHT + insets.bottom, overflow: 'hidden', borderTopWidth: 1, borderTopColor: colors.border }}>
      <BlurView blurTarget={target} blurMethod="dimezisBlurViewSdk31Plus" tint={theme} intensity={40} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: glass[theme] }} />
      <View style={{ flexDirection: 'row', paddingBottom: insets.bottom, height: TAB_BAR_HEIGHT + insets.bottom }}>
        {TABS.map((tab) => {
          const focused = tab === active;
          return (
            <Pressable
              key={tab.href}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={tab.label}
              onPress={() => router.navigate(tab.href)}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
              <View style={{ width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? accentSoft[theme] : 'transparent' }}>
                <SymbolView name={{ ios: tab.ios, android: tab.android, web: tab.android }} size={22} tintColor={focused ? tint : colors.muted} />
              </View>
              <Text size="xs" weight={focused ? 'semibold' : 'medium'} style={{ color: focused ? tint : colors.muted }}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
