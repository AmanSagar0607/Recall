import { router } from 'expo-router';
import { Badge } from 'panelui-native/components/badge';
import { Button } from 'panelui-native/components/button';
import { Card } from 'panelui-native/components/card';
import { EmptyState } from 'panelui-native/components/empty-state';
import { Item } from 'panelui-native/components/item';
import { Kpi } from 'panelui-native/components/kpi';
import { Progress } from 'panelui-native/components/progress';
import { BookIcon, ChevronRightIcon, PlusIcon, TimerIcon } from 'panelui-native/icons';
import { Text } from 'panelui-native/primitives/text';
import { View } from 'react-native';

import { Screen, SectionTitle, Stat, relativeDate } from '@/components/ui';
import { focusTotals, formatClock, formatMinutes, PHASE_LABEL, remaining } from '@/lib/focus';
import { useFocus } from '@/lib/focus-store';
import { formatMarks } from '@/lib/scoring';
import { bankStats, overallAccuracy, playable } from '@/lib/session';
import { useAppStore } from '@/lib/store';

export default function Dashboard() {
  const { banks, attempts } = useAppStore();
  const focus = useFocus();
  const focusTime = focusTotals(focus.sessions);
  const totalQuestions = banks.reduce((sum, b) => sum + b.questions.length, 0);
  const accuracy = overallAccuracy(attempts);
  const lastBank = banks.find((b) => b.id === attempts[0]?.bankId) ?? banks[0];
  const today = attempts.filter((a) => new Date(a.createdAt).toDateString() === new Date().toDateString()).length;

  return (
    <Screen
      title="Recall"
      wordmark
      subtitle={new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
      right={
        <Button size="sm" startContent={<PlusIcon size={16} />} onPress={() => router.push('/import')}>
          Import
        </Button>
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
                <View key={a.id}>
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
                </View>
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
      <Card>
        <Card.Header>
          <View className="flex-row items-center gap-2">
            <Badge variant="secondary" size="sm">
              {attempts.length ? 'Continue' : 'Start here'}
            </Badge>
            {stats.bestPercent !== null && (
              <Badge variant="success" size="sm">
                Best {stats.bestPercent}%
              </Badge>
            )}
          </View>
          <Card.Title numberOfLines={2}>{bank.title}</Card.Title>
          <Card.Description>
            {ready} question{ready === 1 ? '' : 's'} ready · {stats.attempts} attempt{stats.attempts === 1 ? '' : 's'}
          </Card.Description>
        </Card.Header>
        {stats.bestPercent !== null && (
          <Card.Content>
            <Progress value={Math.max(0, stats.bestPercent)} size="sm" color="success" />
          </Card.Content>
        )}
        <Card.Footer>
          <Button className="flex-1" disabled={!ready} onPress={() => router.push({ pathname: '/practice/[id]', params: { id: bank.id } })}>
            Practice
          </Button>
          <Button className="flex-1" variant="outline" startContent={<TimerIcon size={16} />} disabled={!ready} onPress={() => router.push({ pathname: '/bank/[id]', params: { id: bank.id, test: '1' } })}>
            Mock test
          </Button>
          <Button variant="ghost" size="icon" accessibilityLabel="Open bank" onPress={() => router.push({ pathname: '/bank/[id]', params: { id: bank.id } })}>
            <ChevronRightIcon size={18} />
          </Button>
        </Card.Footer>
      </Card>
    );
  }
}
