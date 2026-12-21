import Constants from 'expo-constants';
import { Button } from 'panelui-native/components/button';
import { Card } from 'panelui-native/components/card';
import { Input } from 'panelui-native/components/input';
import { Item } from 'panelui-native/components/item';
import { Switch } from 'panelui-native/components/switch';
import { Tabs } from 'panelui-native/components/tabs';
import { MinusIcon, PlusIcon, ShieldCheckIcon } from 'panelui-native/icons';
import { Text } from 'panelui-native/primitives/text';
import { Linking, Platform, View } from 'react-native';

import { AvatarPicker } from '@/components/avatar';
import { FocusSettingsForm } from '@/components/focus-ui';
import { Screen, SectionTitle, confirmAsync } from '@/components/ui';
import { useFocus } from '@/lib/focus-store';
import { useAppStore } from '@/lib/store';
import type { ThemePreference } from '@/lib/types';

export default function Settings() {
  const { settings, updateSettings, resetAll, engine, banks, attempts } = useAppStore();
  const focus = useFocus();

  const onReset = async () => {
    const ok = await confirmAsync(
      'Delete all data?',
      `This permanently deletes ${banks.length} question bank(s), ${attempts.length} result(s), bookmarks, focus sessions and settings from this device. It cannot be undone.`,
      'Delete everything',
      true,
    );
    if (ok) {
      await resetAll();
      await focus.clearSessions();
      focus.reset();
    }
  };

  return (
    <Screen title="Settings" tabbed>
      <SectionTitle>Profile</SectionTitle>
      <Card>
        <Card.Content className="gap-4 pt-6">
          <Input label="Your first name" value={settings.name} onChangeText={(v) => updateSettings({ name: v })} autoCapitalize="words" maxLength={30} />
          <AvatarPicker value={settings.avatar} name={settings.name} onChange={(i) => updateSettings({ avatar: i })} />
        </Card.Content>
      </Card>

      <SectionTitle>Appearance</SectionTitle>
      <Tabs variant="segmented" defaultValue={settings.theme} value={settings.theme} onValueChange={(v) => updateSettings({ theme: v as ThemePreference })}>
        <Tabs.List>
          <Tabs.Trigger value="system">System</Tabs.Trigger>
          <Tabs.Trigger value="light">Light</Tabs.Trigger>
          <Tabs.Trigger value="dark">Dark</Tabs.Trigger>
        </Tabs.List>
      </Tabs>

      <SectionTitle>Mock test defaults</SectionTitle>
      <Card>
        <Card.Content className="gap-4 pt-6">
          <Stepper label="Questions" value={settings.defaultTestCount} step={5} min={5} max={200} onChange={(v) => updateSettings({ defaultTestCount: v })} />
          <Stepper label="Minutes" value={settings.defaultTestMinutes} step={5} min={5} max={240} onChange={(v) => updateSettings({ defaultTestMinutes: v })} />
          <View className="flex-row items-center justify-between">
            <Text>Shuffle questions</Text>
            <Switch value={settings.shuffleTests} onValueChange={(v) => updateSettings({ shuffleTests: v })} accessibilityLabel="Shuffle questions" />
          </View>
          <Text size="xs" muted>
            Scoring: correct +1, incorrect −0.5, unanswered 0.
          </Text>
        </Card.Content>
      </Card>

      <SectionTitle>Focus timer</SectionTitle>
      <Card>
        <Card.Content className="pt-6">
          <FocusSettingsForm />
        </Card.Content>
      </Card>

      <SectionTitle>Privacy & data</SectionTitle>
      <Item variant="outline" className="bg-card">
        <Item.Media variant="icon">
          <ShieldCheckIcon size={20} />
        </Item.Media>
        <Item.Content>
          <Item.Title>Offline and private</Item.Title>
          <Item.Description>
            No account, no cloud, no analytics. Imported files are read on this device and never uploaded. Data is stored locally with {engine}.
          </Item.Description>
        </Item.Content>
      </Item>
      <Button variant="destructive" onPress={onReset}>
        Delete all data
      </Button>

      <View className="mt-6 items-center gap-1">
        <Text size="sm" muted>
          Created by{' '}
          <Text
            size="sm"
            weight="semibold"
            className="text-foreground underline"
            role="link"
            {...({ href: 'https://amansagar.in', hrefAttrs: { target: '_blank', rel: 'noopener' } } as object)}
            accessibilityLabel="Aman Sagar, opens amansagar.in"
            onPress={Platform.OS === 'web' ? undefined : () => Linking.openURL('https://amansagar.in')}>
            Aman Sagar
          </Text>
        </Text>
        <Text size="xs" muted>
          Recall {Constants.expoConfig?.version ?? ''}
        </Text>
      </View>
    </Screen>
  );
}

function Stepper({ label, value, step, min, max, onChange }: { label: string; value: number; step: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <View className="flex-row items-center justify-between">
      <Text>{label}</Text>
      <View className="flex-row items-center gap-3">
        <Button variant="outline" size="icon" accessibilityLabel={`Decrease ${label}`} disabled={value <= min} onPress={() => onChange(Math.max(min, value - step))}>
          <MinusIcon size={16} />
        </Button>
        <Text weight="semibold" className="w-10 text-center">
          {value}
        </Text>
        <Button variant="outline" size="icon" accessibilityLabel={`Increase ${label}`} disabled={value >= max} onPress={() => onChange(Math.min(max, value + step))}>
          <PlusIcon size={16} />
        </Button>
      </View>
    </View>
  );
}
