import { router } from 'expo-router';
import { Badge } from 'panelui-native/components/badge';
import { Button } from 'panelui-native/components/button';
import { Card } from 'panelui-native/components/card';
import { Chip } from 'panelui-native/components/chip';
import { EmptyState } from 'panelui-native/components/empty-state';
import { Item } from 'panelui-native/components/item';
import { ClockIcon, TimerIcon } from 'panelui-native/icons';
import { Text } from 'panelui-native/primitives/text';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Stagger } from '@/components/motion';
import { TrendChart } from '@/components/trend-chart';
import { Screen, SectionTitle, Stat, confirmAsync, relativeDate } from '@/components/ui';
import { formatMinutes } from '@/lib/focus';
import { useFocus } from '@/lib/focus-store';
import { formatDuration, formatMarks } from '@/lib/scoring';
import { bankStats } from '@/lib/session';
import { useAppStore } from '@/lib/store';

export default function History() {
  const { attempts, clearHistory } = useAppStore();
  const [bankFilter, setBankFilter] = useState<string | null>(null);
  const { sessions: focusSessions } = useFocus();
  const focusShown = bankFilter ? focusSessions.filter((f) => f.bankId === bankFilter) : focusSessions;

  const bankIds = [...new Map(attempts.map((a) => [a.bankId, a.bankTitle])).entries()];
  const shown = bankFilter ? attempts.filter((a) => a.bankId === bankFilter) : attempts;

  const onClear = async () => {
    if (await confirmAsync('Clear history?', 'All practice and test results will be removed from this device. Question banks and bookmarks are kept.', 'Clear', true)) {
      await clearHistory();
      setBankFilter(null);
    }
  };

  return (
    <Screen
      tabbed
      title="History"
      subtitle={`${attempts.length} session${attempts.length === 1 ? '' : 's'}`}
      right={
        attempts.length ? (
          <Button variant="ghost" size="sm" onPress={onClear}>
            Clear
          </Button>
        ) : undefined
      }>
      {!attempts.length ? (
        <EmptyState variant="card">
          <EmptyState.Header>
            <EmptyState.Media>
              <ClockIcon size={28} />
            </EmptyState.Media>
            <EmptyState.Title>No sessions yet</EmptyState.Title>
            <EmptyState.Description>Finish a practice session or a mock test and your results are saved here.</EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
            <Chip selected={bankFilter === null} onPress={() => setBankFilter(null)}>
              All banks
            </Chip>
            {bankIds.map(([id, title]) => (
              <Chip key={id} selected={bankFilter === id} onPress={() => setBankFilter(id)}>
                {title}
              </Chip>
            ))}
          </ScrollView>

          {bankFilter && <BankSummary bankId={bankFilter} />}

          {shown.length >= 2 && (
            <Card>
              <Card.Header>
                <Card.Title size="base">Score trend</Card.Title>
                <Card.Description>{`Last ${Math.min(shown.length, 12)} sessions, % of marks`}</Card.Description>
              </Card.Header>
              <Card.Content>
                <TrendChart points={shown.slice(0, 12).reverse().map((a) => (a.maxScore ? Math.round((a.score / a.maxScore) * 100) : 0))} />
              </Card.Content>
            </Card>
          )}

          <SectionTitle>Sessions</SectionTitle>
          <View className="gap-2">
            {shown.map((a, n) => {
              const percent = a.maxScore ? Math.round((a.score / a.maxScore) * 100) : 0;
              return (
                <Stagger key={a.id} index={n}>
                <Item variant="outline" size="sm" className="bg-card" onPress={() => router.push({ pathname: '/results/[id]', params: { id: a.id } })}>
                  <Item.Content>
                    <View className="flex-row items-center gap-2">
                      <Badge size="xs" variant={a.mode === 'test' ? 'info' : 'secondary'}>
                        {a.mode === 'test' ? 'Test' : 'Practice'}
                      </Badge>
                      <Text size="xs" muted>
                        {relativeDate(a.createdAt)} · {formatDuration(a.durationSeconds)}
                      </Text>
                    </View>
                    <Item.Title numberOfLines={1}>{a.bankTitle}</Item.Title>
                    <Item.Description>
                      ✓ {a.correct} · ✗ {a.incorrect} · — {a.unanswered}
                    </Item.Description>
                  </Item.Content>
                  <Item.Actions className="items-end">
                    <Text weight="bold" className={percent < 0 ? 'text-destructive' : percent >= 70 ? 'text-success' : ''}>
                      {formatMarks(a.score)}/{a.maxScore}
                    </Text>
                    <Text size="xs" muted>
                      {percent}%
                    </Text>
                  </Item.Actions>
                </Item>
                </Stagger>
              );
            })}
          </View>
        </>
      )}
      {focusShown.length > 0 && (
        <>
          <SectionTitle action={<Text size="xs" muted>{formatMinutes(focusShown.reduce((sum, f) => sum + f.minutes, 0))} total</Text>}>Focus sessions</SectionTitle>
          <View className="gap-2">
            {focusShown.slice(0, 50).map((f) => (
              <Item key={f.id} variant="outline" size="sm" className="bg-card">
                <Item.Media variant="icon">
                  <TimerIcon size={18} />
                </Item.Media>
                <Item.Content>
                  <Item.Title numberOfLines={1}>{f.bankTitle ?? 'Focus'}</Item.Title>
                  <Item.Description>{relativeDate(f.startedAt)}</Item.Description>
                </Item.Content>
                <Item.Actions>
                  <Text weight="semibold">{f.minutes} min</Text>
                </Item.Actions>
              </Item>
            ))}
          </View>
        </>
      )}
    </Screen>
  );

  function BankSummary({ bankId }: { bankId: string }) {
    const s = bankStats(bankId, attempts);
    return (
      <Card>
        <Card.Header>
          <Card.Title size="base">Performance</Card.Title>
        </Card.Header>
        <Card.Content>
          <View className="flex-row flex-wrap gap-2">
            <Stat value={s.attempts} label="Sessions" />
            <Stat value={s.bestPercent === null ? '—' : `${s.bestPercent}%`} label="Best score" tone="success" />
            <Stat value={s.avgAccuracy === null ? '—' : `${s.avgAccuracy}%`} label="Avg accuracy" tone="primary" />
          </View>
        </Card.Content>
      </Card>
    );
  }
}
