import { router } from 'expo-router';
import { Button } from 'panelui-native/components/button';
import { Input } from 'panelui-native/components/input';
import { Text } from 'panelui-native/primitives/text';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AvatarPicker } from '@/components/avatar';
import { Logo } from '@/components/logo';
import { useAppStore } from '@/lib/store';

/** First-run screen: a name and an avatar. Both can be changed later in Settings. */
export default function Welcome() {
  const insets = useSafeAreaInsets();
  const { settings, updateSettings } = useAppStore();
  const [name, setName] = useState(settings.name);
  const [avatar, setAvatar] = useState(settings.avatar);

  const done = async () => {
    await updateSettings({ name: name.trim(), avatar, onboarded: true });
    router.replace('/');
  };

  return (
    <KeyboardAvoidingView className="flex-1 bg-background" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerClassName="grow justify-center gap-8 px-6" keyboardShouldPersistTaps="handled" style={{ paddingTop: insets.top }}>
        <View className="items-start gap-5">
          <Logo size={72} />
          <View className="gap-2">
            <Text size="3xl" weight="bold" accessibilityRole="header">
              Welcome to Recall
            </Text>
            <Text muted>Tell us what to call you and pick an avatar. You can change both later in Settings.</Text>
          </View>
        </View>
        <Input label="Your first name" value={name} onChangeText={setName} placeholder="e.g. Aman" autoCapitalize="words" autoComplete="given-name" maxLength={30} returnKeyType="done" onSubmitEditing={done} />
        <View className="gap-3">
          <Text size="sm" weight="semibold">
            Choose an avatar
          </Text>
          <AvatarPicker value={avatar} name={name} onChange={setAvatar} />
        </View>
      </ScrollView>
      <View className="px-6 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
        <Button size="lg" className="h-14 rounded-2xl" onPress={done}>
          {name.trim() ? 'Continue' : 'Skip for now'}
        </Button>
      </View>
    </KeyboardAvoidingView>
  );
}
