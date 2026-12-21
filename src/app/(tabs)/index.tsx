import { router } from 'expo-router';
import { Button } from 'panelui-native/components/button';
import { EmptyState } from 'panelui-native/components/empty-state';
import { Item } from 'panelui-native/components/item';
import { Kpi } from 'panelui-native/components/kpi';
import { BookIcon, ChevronRightIcon, PlusIcon, TimerIcon } from 'panelui-native/icons';
import { Text } from 'panelui-native/primitives/text';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { ScaleOnPress, Stagger } from '@/components/motion';
import { Screen, SectionTitle, Stat, relativeDate } from '@/components/ui';
import { focusTotals, formatClock, formatMinutes, PHASE_LABEL, remaining } from '@/lib/focus';
import { useFocus } from '@/lib/focus-store';
import { heroGradient } from '@/constants/tokens';
import { useThemeName } from '@/hooks/use-theme';
import { formatMarks } from '@/lib/scoring';
import { bankStats, overallAccuracy, playable } from '@/lib/session';
import { useAppStore } from '@/lib/store';

export default function Dashboard() {
  const { banks, attempts, settings } = useAppStore();
  const themeName = useThemeName();
  const focus = useFocus();
  const focusTime = focusTotals(focus.sessions);
  const totalQuestions = banks.reduce((sum, b) => sum + b.questions.length, 0);
  const accuracy = overallAccuracy(attempts);
  const lastBank = banks.find((b) => b.id === attempts[0]?.bankId) ?? banks[0];
  const today = attempts.filter((a) => new Date(a.createdAt).toDateString() === new Date().toDateString()).length;

  return (
    <Screen
      tabbed
      title="Recall"
      wordmark
      subtitle={`${settings.name ? `Hi, ${settings.name} · ` : ''}${new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}`}
      right={
        <View className="flex-row items-center gap-3">
        <Pressable accessibilityRole="button" accessibilityLabel="Open settings" onPress={() => router.push('/settings')}>
          <Avatar index={settings.avatar} name={settings.name} size={36} />
        </Pressable>
        <Button size="sm" startContent={<PlusIcon size={16} />} onPress={() => router.push('/import')}>
          Import
        </Button>
        </View>
      }>
      {!banks.length ? (
        <EmptyState variant="card">
          <EmptyState.Header>
            <EmptyState.Media>
              <BookIcon size={28} />
            </EmptyState.Media>
            <EmptyState.Title>No question banks yet</EmptyState.Title>
            <EmptyState.Description>Import a PDF, Word, ODT, Excel, CSV or text file. Everything stays on this device.</EmptyState.Description>
          </EmptyState.Header>
          <EmptyState.Content>
            <Button onPress={() => router.push('/import')}>Import questions</Button>
          </EmptyState.Content>
        </EmptyState>
      ) : (
        <>
          {lastBank && <ContinueCard bankId={lastBank.id} />}

          <View className="flex-row flex-wrap gap-3">
            <Stat value={banks.length} label="Banks" />
            <Stat value={totalQuestions} label="Questions" />
            <Stat value={accuracy === null ? '—' : `${accuracy}%`} label="Accuracy" tone={accuracy === null ? undefined : accuracy >= 70 ? 'success' : 'warning'} />
          </View>
          <Text size="sm" muted>
            {today ? `${today} session${today === 1 ? '' : 's'} today. Keep going.` : 'No sessions yet today.'}
          </Text>

          <SectionTitle
            action={
              <Button variant="ghost" size="xs" startContent={<TimerIcon size={14} />} onPress={() => router.push('/focus')}>
                {focus.state.status === 'idle' ? 'Open timer' : `${PHASE_LABEL[focus.state.phase]} ${formatClock(remaining(focus.state, focus.now))}`}
              </Button>
            }>
            Focus
          </SectionTitle>
          <View className="flex-row gap-3">
            <Kpi className="flex-1">
              <Kpi.Header>
                <Kpi.Title>Focus today</Kpi.Title>
              </Kpi.Header>
              <Kpi.Content>
                <Kpi.Value>{formatMinutes(focusTime.today)}</Kpi.Value>
              </Kpi.Content>
            </Kpi>
            <Kpi className="flex-1">
              <Kpi.Header>
                <Kpi.Title>Last 7 days</Kpi.Title>
              </Kpi.Header>
              <Kpi.Content>
                <Kpi.Value>{formatMinutes(focusTime.week)}</Kpi.Value>
              </Kpi.Content>
            </Kpi>
          </View>

          <SectionTitle
            action={
              attempts.length ? (
                <Button variant="ghost" size="xs" onPress={() => router.push('/history')}>
                  See all
                </Button>
              ) : undefined
            }>
            Recent activity
          </SectionTitle>
          {attempts.length ? (
            <Item.Group className="overflow-hidden rounded-2xl border border-border bg-card">
              {attempts.slice(0, 4).map((a, i) => (
                <Stagger key={a.id} index={i}>
                  {i > 0 && <Item.Separator />}
                  <Item onPress={() => router.push({ pathname: '/results/[id]', params: { id: a.id } })}>
                    <Item.Content>
                      <Item.Title numberOfLines={1}>{a.bankTitle}</Item.Title>
                      <Item.Description>
                        {a.mode === 'test' ? 'Test' : 'Practice'} · {relativeDate(a.createdAt)}
                      </Item.Description>
                    </Item.Content>
                    <Item.Actions>
                      <Text weight="semibold" className={a.score < 0 ? 'text-destructive' : ''}>
                        {formatMarks(a.score)}/{a.maxScore}
                      </Text>
                    </Item.Actions>
                  </Item>
                </Stagger>
              ))}
            </Item.Group>
          ) : (
            <Text muted size="sm">
              Your practice and test results will appear here.
            </Text>
          )}
        </>
      )}
    </Screen>
  );

  function ContinueCard({ bankId }: { bankId: string }) {
    const bank = banks.find((b) => b.id === bankId)!;
    const stats = bankStats(bank.id, attempts);
    const ready = playable(bank).length;
    return (
      <LinearGradient
        colors={[...heroGradient[themeName]]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ borderRadius: 24, padding: 20, gap: 16 }}>
        <View className="flex-row items-center gap-2">
          <View className="rounded-full bg-white/20 px-3 py-1">
            <Text size="xs" weight="semibold" className="uppercase tracking-widest text-white">
              {attempts.length ? 'Continue' : 'Start here'}
            </Text>
          </View>
          {stats.bestPercent !== null && (
            <View className="rounded-full bg-white/20 px-3 py-1">
              <Text size="xs" weight="semibold" className="text-white">
                Best {stats.bestPercent}%
              </Text>
            </View>
          )}
          <View className="flex-1" />
          <Button variant="ghost" size="icon" accessibilityLabel="Open bank" onPress={() => router.push({ pathname: '/bank/[id]', params: { id: bank.id } })}>
            <ChevronRightIcon size={20} color="#fff" />
          </Button>
        </View>
        <View className="gap-1">
          <Text size="2xl" weight="bold" numberOfLines={2} className="text-white">
            {bank.title}
          </Text>
          <Text size="sm" className="text-white/80">
            {ready} question{ready === 1 ? '' : 's'} ready · {stats.attempts} attempt{stats.attempts === 1 ? '' : 's'}
          </Text>
        </View>
        {stats.bestPercent !== null && (
          <View className="h-2 overflow-hidden rounded-full bg-white/25">
            <View className="h-2 rounded-full bg-white" style={{ width: `${Math.max(0, Math.min(100, stats.bestPercent))}%` }} />
          </View>
        )}
        <View className="flex-row gap-3">
          <ScaleOnPress className="flex-1">
          <Button
            className="h-14 rounded-2xl bg-white"
            disabled={!ready}
            onPress={() => router.push({ pathname: '/practice/[id]', params: { id: bank.id } })}>
            <Text weight="semibold" className="text-[#3B46B5]">
              Practice
            </Text>
          </Button>
          </ScaleOnPress>
          <ScaleOnPress className="flex-1">
          <Button
            className="h-14 rounded-2xl border border-white/40 bg-white/15"
            disabled={!ready}
            startContent={<TimerIcon size={16} color="#fff" />}
            onPress={() => router.push({ pathname: '/bank/[id]', params: { id: bank.id, test: '1' } })}>
            <Text weight="semibold" className="text-white">
              Mock test
            </Text>
          </Button>
          </ScaleOnPress>
        </View>
      </LinearGradient>
    );
  }
}
