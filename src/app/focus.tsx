import { Badge } from 'panelui-native/components/badge';
import { Button } from 'panelui-native/components/button';
import { ButtonGroup } from 'panelui-native/components/button-group';
import { Card } from 'panelui-native/components/card';
import { Chip } from 'panelui-native/components/chip';
import { Progress } from 'panelui-native/components/progress';
import { PauseIcon, PlayIcon, RotateCcwIcon, SunIcon, TimerIcon } from 'panelui-native/icons';
import { Text } from 'panelui-native/primitives/text';
import { useEffect, useEffectEvent } from 'react';
import { Platform, ScrollView, View } from 'react-native';

import { FocusSettingsForm } from '@/components/focus-ui';
import { Screen, SectionTitle } from '@/components/ui';
import * as F from '@/lib/focus';
import { useFocus } from '@/lib/focus-store';
import { useAppStore } from '@/lib/store';

export default function FocusScreen() {
  const { banks } = useAppStore();
  const { loaded, state, now, settings, sessions, start, pause, reset, skip, setBank } = useFocus();
  const left = F.remaining(state, now);
  const elapsedPercent = state.durationMs ? Math.min(100, ((state.durationMs - left) / state.durationMs) * 100) : 0;
  const isBreak = state.phase !== 'focus';
  const today = F.focusTotals(sessions).today;

  const toggle = () => (state.status === 'running' ? pause() : start());

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Space on a focused button already presses it; only handle it when focus is elsewhere.
    if (e.key === ' ' && target?.getAttribute('role') !== 'button' && target?.tagName !== 'BUTTON') {
      e.preventDefault();
      toggle();
    } else if (e.key.toLowerCase() === 'r') reset();
    else if (e.key.toLowerCase() === 'n') skip();
  });
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const listener = (e: KeyboardEvent) => onKey(e);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  const statusText = state.status === 'running' ? 'Running' : state.status === 'paused' ? 'Paused' : 'Ready';

  return (
    <Screen back title="Focus timer" subtitle={`Today ${F.formatMinutes(today)} focused`}>
      <Card>
        <Card.Content className="items-center gap-3 pt-6">
          <View className="flex-row items-center gap-2">
            <Badge variant={isBreak ? 'secondary' : 'default'} size="sm">
              {isBreak ? '☀ ' : '◉ '}
              {F.PHASE_LABEL[state.phase]}
            </Badge>
            <Text size="sm" muted>
              Round {state.round} of {settings.focusRounds}
            </Text>
          </View>
          <Text
            accessibilityRole="timer"
            accessibilityLabel={`${F.PHASE_LABEL[state.phase]}, ${F.formatClock(left)} remaining, ${statusText}`}
            className="text-7xl font-bold tabular-nums tracking-tight"
            style={{ fontVariant: ['tabular-nums'] }}>
            {loaded ? F.formatClock(left) : '--:--'}
          </Text>
          <Text size="sm" muted>
            {statusText}
            {state.status === 'idle' && isBreak ? ' · break' : ''}
          </Text>
          <Progress value={elapsedPercent} size="sm" className="w-full" accessibilityLabel={`${Math.round(elapsedPercent)}% of this phase done`} />
          <ButtonGroup className="mt-2" attached={false}>
            <Button
              className="min-w-[120px]"
              startContent={state.status === 'running' ? <PauseIcon size={16} /> : <PlayIcon size={16} />}
              onPress={toggle}
              accessibilityLabel={state.status === 'running' ? 'Pause' : state.status === 'paused' ? 'Resume' : 'Start'}>
              {state.status === 'running' ? 'Pause' : state.status === 'paused' ? 'Resume' : 'Start'}
            </Button>
            <Button variant="outline" startContent={<RotateCcwIcon size={16} />} onPress={reset} accessibilityLabel="Reset timer">
              Reset
            </Button>
            <Button variant="outline" startContent={isBreak ? <TimerIcon size={16} /> : <SunIcon size={16} />} onPress={skip} accessibilityLabel="Skip to next phase">
              Skip
            </Button>
          </ButtonGroup>
          {Platform.OS === 'web' && (
            <Text size="xs" muted>
              Keyboard: Space start/pause · R reset · N skip
            </Text>
          )}
        </Card.Content>
      </Card>

      {banks.length > 0 && (
        <>
          <SectionTitle>Studying</SectionTitle>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
            <Chip selected={!state.bankId} onPress={() => setBank(null)}>
              No bank
            </Chip>
            {banks.map((b) => (
              <Chip key={b.id} selected={state.bankId === b.id} onPress={() => setBank(b.id)}>
                {b.title}
              </Chip>
            ))}
          </ScrollView>
        </>
      )}

      <SectionTitle>Timer settings</SectionTitle>
      <Card>
        <Card.Content className="pt-6">
          <FocusSettingsForm />
        </Card.Content>
      </Card>
      <Text size="xs" muted>
        Only finished focus phases are saved. Skipped or reset ones are not. The focus timer is hidden during mock tests and never changes the test timer.
      </Text>
    </Screen>
  );
}
