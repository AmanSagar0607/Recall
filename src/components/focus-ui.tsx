import { router } from 'expo-router';
import { Micro } from 'panelui-native/components/micro';
import { NumberInput } from 'panelui-native/components/number-input';
import { Switch } from 'panelui-native/components/switch';
import { useToast } from 'panelui-native/components/toast';
import { SunIcon, TimerIcon } from 'panelui-native/icons';
import { Text } from 'panelui-native/primitives/text';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';

import * as F from '@/lib/focus';
import { requestNotificationPermission, useFocus } from '@/lib/focus-store';
import { useAppStore } from '@/lib/store';
import type { FocusSettings } from '@/lib/types';

const NUMBER_FIELDS: { key: keyof typeof F.FOCUS_LIMITS; label: string; unit: string }[] = [
  { key: 'focusMinutes', label: 'Focus', unit: 'min' },
  { key: 'shortBreakMinutes', label: 'Short break', unit: 'min' },
  { key: 'longBreakMinutes', label: 'Long break', unit: 'min' },
  { key: 'focusRounds', label: 'Rounds before long break', unit: 'rounds' },
];

/** Focus durations and alerts. Shared by the Focus screen and Settings; saved through the app settings. */
export function FocusSettingsForm() {
  const { settings, updateSettings } = useAppStore();
  const { state } = useFocus();
  const { toast } = useToast();

  const setNumber = (key: keyof typeof F.FOCUS_LIMITS, raw: number) => {
    const value = F.validateFocusValue(key, raw);
    if (value === null) {
      const { min, max } = F.FOCUS_LIMITS[key];
      toast.show({ variant: 'warning', label: 'Not saved', description: `Use a whole number from ${min} to ${max}.` });
      return;
    }
    updateSettings({ [key]: value } as Partial<FocusSettings>);
  };

  const setNotify = async (on: boolean) => {
    if (!on) return updateSettings({ focusNotify: false });
    const granted = await requestNotificationPermission();
    if (granted) updateSettings({ focusNotify: true });
    else toast.show({ variant: 'warning', label: 'Notifications blocked', description: 'Allow notifications for this site in the browser to use this option.' });
  };

  return (
    <View className="gap-4">
      <View className="flex-row flex-wrap gap-3">
        {NUMBER_FIELDS.map(({ key, label, unit }) => (
          <NumberInput
            key={key}
            containerClassName="min-w-[150px] flex-1"
            label={label}
            description={`${F.FOCUS_LIMITS[key].min}–${F.FOCUS_LIMITS[key].max} ${unit}`}
            value={settings[key]}
            min={F.FOCUS_LIMITS[key].min}
            max={F.FOCUS_LIMITS[key].max}
            step={1}
            onValueChange={(v) => setNumber(key, v)}
          />
        ))}
      </View>
      {state.status !== 'idle' && (
        <Text size="xs" muted>
          New lengths apply from the next phase, or now if you reset.
        </Text>
      )}
      <ToggleRow label="Sound" value={settings.focusSound} onChange={(v) => updateSettings({ focusSound: v })} hint={Platform.OS === 'web' ? undefined : 'Sound plays in the web version only'} />
      <ToggleRow label="Vibration" value={settings.focusVibration} onChange={(v) => updateSettings({ focusVibration: v })} />
      <ToggleRow label="Start next phase automatically" value={settings.focusAutoStart} onChange={(v) => updateSettings({ focusAutoStart: v })} />
      {Platform.OS === 'web' && (
        <ToggleRow label="Browser notification" value={settings.focusNotify} onChange={setNotify} hint="Asks the browser for permission when you turn it on" />
      )}
    </View>
  );
}

function ToggleRow({ label, value, onChange, hint }: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <View className="flex-row items-center justify-between gap-4">
      <View className="flex-1">
        <Text>{label}</Text>
        {hint ? (
          <Text size="xs" muted>
            {hint}
          </Text>
        ) : null}
      </View>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={label} />
    </View>
  );
}

/** Compact status pill for the practice header. Shown only while a focus timer is running or paused. */
export function FocusPill({ bankId }: { bankId?: string }) {
  const { state, now, setBank } = useFocus();
  const active = state.status !== 'idle';

  // Link the session to the bank being practised, if it isn't linked yet.
  useEffect(() => {
    if (active && bankId && state.phase === 'focus' && !state.bankId) setBank(bankId);
  }, [active, bankId, state.phase, state.bankId, setBank]);

  if (!active) return null;
  const left = F.formatClock(F.remaining(state, now));
  const label = `${F.PHASE_LABEL[state.phase]}${state.status === 'paused' ? ' · paused' : ''}`;
  return (
    <Micro
      floating={false}
      expanded={false}
      onExpandedChange={(open) => open && router.push('/focus')}
      tone={state.phase === 'focus' ? 'default' : 'info'}
      accessibilityHint="Opens the focus timer">
      <Micro.Summary icon={state.phase === 'focus' ? <TimerIcon size={14} /> : <SunIcon size={14} />} label={label} detail={left} />
    </Micro>
  );
}
