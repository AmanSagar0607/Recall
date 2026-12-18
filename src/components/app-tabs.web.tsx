// Web (dev preview) navigation: bottom tabs at phone widths, a left rail on wide windows.
import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import { SymbolView, type AndroidSymbol } from 'expo-symbols';
import { Text } from 'panelui-native/primitives/text';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useColors } from '@/components/ui';

export const WIDE_BREAKPOINT = 900;

const TABS = [
  { name: 'index', href: '/', label: 'Home', icon: 'home' },
  { name: 'library', href: '/library', label: 'Library', icon: 'library_books' },
  { name: 'history', href: '/history', label: 'History', icon: 'history' },
  { name: 'settings', href: '/settings', label: 'Settings', icon: 'settings' },
] as const satisfies readonly { name: string; href: string; label: string; icon: AndroidSymbol }[];

export default function AppTabs() {
  const wide = useWindowDimensions().width >= WIDE_BREAKPOINT;
  return (
    <Tabs style={wide ? styles.rowRoot : styles.root}>
      {wide ? (
        <TabList asChild>
          <View style={styles.rail} className="border-r border-border bg-card px-3 pt-6">
            <Text size="xl" weight="bold" className="mb-6 px-3">
              Recall
            </Text>
            {TABS.map((tab) => (
              <TabTrigger key={tab.name} name={tab.name} href={tab.href} asChild>
                <TabButton label={tab.label} icon={tab.icon} wide />
              </TabTrigger>
            ))}
          </View>
        </TabList>
      ) : null}
      <TabSlot style={styles.slot} />
      {!wide ? (
        <TabList asChild>
          <View style={styles.bar} className="border-t border-border bg-card px-2 pb-2 pt-1">
            {TABS.map((tab) => (
              <TabTrigger key={tab.name} name={tab.name} href={tab.href} asChild>
                <TabButton label={tab.label} icon={tab.icon} />
              </TabTrigger>
            ))}
          </View>
        </TabList>
      ) : null}
    </Tabs>
  );
}

function TabButton({ label, icon, wide, isFocused, ref, ...props }: TabTriggerSlotProps & { label: string; icon: AndroidSymbol; wide?: boolean }) {
  const colors = useColors();
  const tint = isFocused ? colors.foreground : colors.muted;
  return (
    <Pressable
      ref={ref as never} // expo-router types this ref as the View component, not an instance
      {...props}
      role="tab"
      aria-selected={isFocused}
      accessibilityLabel={label}
      style={wide ? styles.railButton : styles.barButton}
      className={`rounded-xl focus-visible:outline-2 focus-visible:outline-ring ${wide && isFocused ? 'bg-secondary' : ''}`}>
      <View className={!wide ? `rounded-full px-5 py-1 ${isFocused ? 'bg-secondary' : ''}` : ''}>
        <SymbolView name={{ web: icon, android: icon }} size={22} tintColor={tint} />
      </View>
      <Text size={wide ? 'sm' : 'xs'} weight={isFocused ? 'semibold' : 'normal'} muted={!isFocused}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  rowRoot: { flex: 1, flexDirection: 'row' },
  slot: { flex: 1 },
  rail: { width: 220, flexDirection: 'column', justifyContent: 'flex-start', alignItems: 'stretch' },
  bar: { flexDirection: 'row', justifyContent: 'space-around' },
  barButton: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 4 },
  railButton: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 4 },
});
