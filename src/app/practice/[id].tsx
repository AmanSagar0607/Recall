import { router, useLocalSearchParams } from 'expo-router';
import { Alert } from 'panelui-native/components/alert';
import { Button } from 'panelui-native/components/button';
import { EmptyState } from 'panelui-native/components/empty-state';
import { Progress } from 'panelui-native/components/progress';
import { ToggleButton } from 'panelui-native/components/toggle-button';
import { BookmarkIcon, ChevronLeftIcon, ChevronRightIcon, RotateCcwIcon } from 'panelui-native/icons';
import { Text } from 'panelui-native/primitives/text';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { OptionRow, useSessionKeys, type OptionState } from '@/components/session-ui';
import { FocusPill } from '@/components/focus-ui';
import { Screen, confirmAsync, useColors } from '@/components/ui';
import { letter } from '@/lib/parse/core';
import { formatMarks, scoreAnswers } from '@/lib/scoring';
import { buildAttempt, playable, selectQuestions, type PracticeScope } from '@/lib/session';
import { useAppStore, useBank } from '@/lib/store';

export default function PracticeScreen() {
  const { id, scope = 'all', attempt: retryOf } = useLocalSearchParams<{ id: string; scope?: PracticeScope; attempt?: string }>();
  const bank = useBank(id);
  const { bookmarks, attempts, toggleBookmark, addAttempt } = useAppStore();
  const colors = useColors();
  // Freeze the question set when the session starts so bookmarking/answering doesn't reshuffle it.
  const [questions] = useState(() => {
    if (!bank) return [];
    if (retryOf) {
      // "Retry wrong only": the questions answered incorrectly in that attempt.
      const wrong = new Set(attempts.find((a) => a.id === retryOf)?.items.filter((i) => i.selected !== null && i.selected !== i.correctIndex).map((i) => i.questionId));
      return playable(bank).filter((q) => wrong.has(q.id));
    }
    return selectQuestions(bank, scope, bookmarks, attempts);
  });
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<(number | null)[]>(() => questions.map(() => null));
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [saving, setSaving] = useState(false);

  const summary = useMemo(() => scoreAnswers(questions.map((q, i) => ({ selected: selected[i], correctIndex: q.correctIndex }))), [questions, selected]);

  const q = questions[index];
  const choice = q ? selected[index] : null;
  const answered = choice !== null;

  const pick = (i: number) => {
    if (!q || answered || i >= q.options.length) return;
    setSelected((s) => s.map((v, j) => (j === index ? i : v)));
  };
  const go = (delta: number) => setIndex((i) => Math.min(questions.length - 1, Math.max(0, i + delta)));

  useSessionKeys({ pick, prev: () => go(-1), next: () => go(1), bookmark: () => q && bank && toggleBookmark(q.id, bank.id) });

  if (!bank || !questions.length) {
    return (
      <Screen title="Practice" back>
        <EmptyState variant="card">
          <EmptyState.Header>
            <EmptyState.Title>{bank ? 'No questions to practise' : 'Bank not found'}</EmptyState.Title>
            <EmptyState.Description>{bank ? 'This selection is empty. Pick a different set on the bank page.' : 'It may have been deleted.'}</EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      </Screen>
    );
  }

  const restart = async () => {
    if (await confirmAsync('Restart practice?', 'Your answers in this session will be cleared.', 'Restart')) {
      setSelected(questions.map(() => null));
      setIndex(0);
      setStartedAt(Date.now());
    }
  };

  const finish = async () => {
    const left = summary.unanswered;
    if (left && !(await confirmAsync('Finish practice?', `${left} question(s) are unanswered and score 0.`, 'Finish'))) return;
    setSaving(true);
    const attempt = buildAttempt({ bank, mode: 'practice', questions, selected, marked: questions.map(() => false), durationSeconds: (Date.now() - startedAt) / 1000, timeLimitSeconds: null });
    await addAttempt(attempt);
    router.replace({ pathname: '/results/[id]', params: { id: attempt.id } });
  };

  const stateFor = (i: number): OptionState => {
    if (!answered) return 'idle';
    if (i === q.correctIndex) return i === choice ? 'correct' : 'answer';
    if (i === choice) return 'wrong';
    return 'dimmed';
  };
  const isLast = index === questions.length - 1;
  const bookmarked = bookmarks.has(q.id);

  return (
    <Screen
      title={bank.title}
      subtitle={`Practice · ${formatMarks(summary.score)} marks so far`}
      back
      right={
        <View className="flex-row items-center gap-1">
          <FocusPill bankId={bank.id} />
          <Button variant="ghost" size="icon" accessibilityLabel="Restart practice" onPress={restart}>
            <RotateCcwIcon size={18} />
          </Button>
        </View>
      }
      footer={
        <View className="flex-row items-center gap-2">
          <Button variant="outline" size="icon" accessibilityLabel="Previous question" disabled={index === 0} onPress={() => go(-1)}>
            <ChevronLeftIcon size={18} />
          </Button>
          {isLast ? (
            <Button className="flex-1" loading={saving} onPress={finish}>
              Finish practice
            </Button>
          ) : (
            <Button className="flex-1" endContent={<ChevronRightIcon size={16} />} onPress={() => go(1)} variant={answered ? 'primary' : 'outline'}>
              {answered ? 'Next question' : 'Skip'}
            </Button>
          )}
        </View>
      }>
      <View className="gap-2">
        <View className="flex-row items-center justify-between">
          <Text size="sm" muted>
            {`Question ${index + 1} of ${questions.length}`}
          </Text>
          <Text size="sm" muted>
            {`✓ ${summary.correct}  ✗ ${summary.incorrect}`}
          </Text>
        </View>
        <Progress value={((index + 1) / questions.length) * 100} size="sm" accessibilityLabel="Progress" />
      </View>

      <View className="flex-row items-start gap-3">
        <Text size="xl" weight="semibold" className="flex-1 leading-8">
          {q.prompt}
        </Text>
        <ToggleButton
          size="sm"
          iconOnly
          selected={bookmarked}
          onSelectedChange={() => toggleBookmark(q.id, bank.id)}
          accessibilityLabel={bookmarked ? 'Remove bookmark' : 'Bookmark question'}>
          <BookmarkIcon size={18} color={colors.foreground} fill={bookmarked ? colors.foreground : 'none'} />
        </ToggleButton>
      </View>

      <View className="gap-2" accessibilityRole="radiogroup">
        {q.options.map((option, i) => (
          <OptionRow key={i} index={i} text={option} state={stateFor(i)} onPress={() => pick(i)} disabled={answered} />
        ))}
      </View>

      {answered && (
        <Alert variant={choice === q.correctIndex ? 'success' : 'destructive'}>
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{choice === q.correctIndex ? 'Correct (+1)' : `Incorrect (−0.5) · answer is ${letter(q.correctIndex)}`}</Alert.Title>
            {q.explanation ? <Alert.Description>{q.explanation}</Alert.Description> : null}
          </Alert.Content>
        </Alert>
      )}
      <Text size="xs" muted className="text-center">
        Keyboard: 1–9 or A–H to answer · ← → to move · S to bookmark
      </Text>
    </Screen>
  );
}
