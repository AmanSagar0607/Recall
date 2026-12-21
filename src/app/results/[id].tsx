import { router, useLocalSearchParams } from 'expo-router';
import { Alert } from 'panelui-native/components/alert';
import { Badge } from 'panelui-native/components/badge';
import { Button } from 'panelui-native/components/button';
import { Card } from 'panelui-native/components/card';
import { Chip } from 'panelui-native/components/chip';
import { EmptyState } from 'panelui-native/components/empty-state';
import { Text } from 'panelui-native/primitives/text';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { ScoreRing } from '@/components/score-ring';
import { OptionRow, type OptionState } from '@/components/session-ui';
import { Screen, SectionTitle, Stat, relativeDate } from '@/components/ui';
import { formatDuration, formatMarks, scoreAnswers } from '@/lib/scoring';
import { useAppStore } from '@/lib/store';
import type { AttemptItem } from '@/lib/types';

type Filter = 'all' | 'incorrect' | 'unanswered' | 'correct' | 'bookmarked' | 'marked';

const status = (item: AttemptItem) => (item.selected === null ? 'unanswered' : item.selected === item.correctIndex ? 'correct' : 'incorrect');

export default function ResultsScreen() {
  const { id, timedOut } = useLocalSearchParams<{ id: string; timedOut?: string }>();
  const { attempts, bookmarks, banks } = useAppStore();
  const attempt = attempts.find((a) => a.id === id);
  const [filter, setFilter] = useState<Filter>('all');

  if (!attempt) {
    return (
      <Screen title="Results" back>
        <EmptyState variant="card">
          <EmptyState.Header>
            <EmptyState.Title>Result not found</EmptyState.Title>
            <EmptyState.Description>It may have been cleared from history.</EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      </Screen>
    );
  }

  // Recomputed with the shared scoring function rather than trusting stored totals.
  const s = scoreAnswers(attempt.items);
  const percent = s.maxScore ? Math.round((s.score / s.maxScore) * 100) : 0;
  const bankExists = banks.some((b) => b.id === attempt.bankId);
  const filters: { key: Filter; label: string; match: (i: AttemptItem) => boolean }[] = [
    { key: 'all', label: 'All', match: () => true },
    { key: 'incorrect', label: '✗ Incorrect', match: (i) => status(i) === 'incorrect' },
    { key: 'unanswered', label: '— Unanswered', match: (i) => status(i) === 'unanswered' },
    { key: 'correct', label: '✓ Correct', match: (i) => status(i) === 'correct' },
    { key: 'bookmarked', label: 'Bookmarked', match: (i) => bookmarks.has(i.questionId) },
    ...(attempt.mode === 'test' ? [{ key: 'marked' as const, label: '⚑ Marked', match: (i: AttemptItem) => i.marked }] : []),
  ];
  const active = filters.find((f) => f.key === filter) ?? filters[0];
  const shown = attempt.items.map((item, n) => ({ item, n })).filter(({ item }) => active.match(item));

  return (
    <Screen
      title="Results"
      subtitle={`${attempt.bankTitle} · ${attempt.mode === 'test' ? 'Mock test' : 'Practice'} · ${relativeDate(attempt.createdAt)}`}
      back
      footer={
        <View className="flex-row gap-2">
          {bankExists && (
            <Button className="flex-1" variant="outline" onPress={() => router.replace({ pathname: '/bank/[id]', params: { id: attempt.bankId } })}>
              Back to bank
            </Button>
          )}
          <Button className="flex-1" onPress={() => router.replace('/')}>
            Done
          </Button>
        </View>
      }>
      {timedOut === '1' && (
        <Alert variant="warning">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Time is up</Alert.Title>
            <Alert.Description>The test was submitted automatically.</Alert.Description>
          </Alert.Content>
        </Alert>
      )}

      <Card>
        <Card.Content className="items-center gap-4 pt-6">
          <ScoreRing percent={percent} label={`${percent}%`} caption="score" />
          <Text size="2xl" weight="bold" className={s.score < 0 ? 'text-destructive-foreground' : ''}>
            {`${formatMarks(s.score)} / ${s.maxScore} marks`}
          </Text>
          <Text size="sm" muted className="text-center">
            {`accuracy ${s.accuracy}% · time ${formatDuration(attempt.durationSeconds)}${attempt.timeLimitSeconds ? ` of ${formatDuration(attempt.timeLimitSeconds)}` : ''}`}
          </Text>
          {bankExists && s.incorrect > 0 && (
            <Button className="mt-2 w-full" variant="outline" onPress={() => router.replace({ pathname: '/practice/[id]', params: { id: attempt.bankId, attempt: attempt.id } })}>
              {`Retry wrong only (${s.incorrect})`}
            </Button>
          )}
        </Card.Content>
      </Card>

      <View className="flex-row flex-wrap gap-3">
        <Stat value={`✓ ${s.correct}`} label={`Correct (+${s.correct})`} tone="success" />
        <Stat value={`✗ ${s.incorrect}`} label={`Incorrect (−${formatMarks(s.incorrect * 0.5)})`} tone="destructive" />
        <Stat value={`— ${s.unanswered}`} label="Unanswered (0)" />
      </View>

      <SectionTitle>Review answers</SectionTitle>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {filters.map((f) => (
          <Chip key={f.key} selected={filter === f.key} onPress={() => setFilter(f.key)}>
            {`${f.label} · ${attempt.items.filter(f.match).length}`}
          </Chip>
        ))}
      </ScrollView>

      {shown.length === 0 && (
        <Text muted className="py-6 text-center">
          No questions in this filter.
        </Text>
      )}
      {shown.map(({ item, n }) => {
        const st = status(item);
        return (
          <Card key={`${item.questionId}-${n}`}>
            <Card.Content className="gap-3 pt-5">
              <View className="flex-row flex-wrap items-center gap-2">
                <Text weight="bold" muted>{`Q${n + 1}`}</Text>
                <Badge size="xs" variant={st === 'correct' ? 'success' : st === 'incorrect' ? 'destructive' : 'secondary'}>
                  {st === 'correct' ? '✓ Correct +1' : st === 'incorrect' ? '✗ Incorrect −0.5' : '— Unanswered 0'}
                </Badge>
                {item.marked && (
                  <Badge size="xs" variant="warning">
                    ⚑ Marked
                  </Badge>
                )}
              </View>
              <Text weight="medium">{item.prompt}</Text>
              <View className="gap-2">
                {item.options.map((o, i) => {
                  const state: OptionState = i === item.correctIndex ? (i === item.selected ? 'correct' : 'answer') : i === item.selected ? 'wrong' : 'dimmed';
                  return <OptionRow key={i} index={i} text={o} state={state} disabled />;
                })}
              </View>
              {item.explanation ? (
                <Text size="sm" muted>
                  {`Explanation: ${item.explanation}`}
                </Text>
              ) : null}
            </Card.Content>
          </Card>
        );
      })}
    </Screen>
  );
}
