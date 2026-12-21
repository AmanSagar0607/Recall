import { router, useLocalSearchParams } from 'expo-router';
import { Badge } from 'panelui-native/components/badge';
import { Button } from 'panelui-native/components/button';
import { Countdown } from 'panelui-native/components/countdown';
import { Dialog } from 'panelui-native/components/dialog';
import { EmptyState } from 'panelui-native/components/empty-state';
import { Progress } from 'panelui-native/components/progress';
import { ToggleButton } from 'panelui-native/components/toggle-button';
import { ChevronLeftIcon, ChevronRightIcon } from 'panelui-native/icons';
import { Text } from 'panelui-native/primitives/text';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { ScaleOnPress } from '@/components/motion';
import { OptionRow, useSessionKeys } from '@/components/session-ui';
import { Screen, SectionTitle } from '@/components/ui';
import { buildAttempt, playable, shuffle } from '@/lib/session';
import { useAppStore, useBank } from '@/lib/store';

export default function TestScreen() {
  const params = useLocalSearchParams<{ id: string; count?: string; minutes?: string; shuffle?: string }>();
  const bank = useBank(params.id);
  const { addAttempt } = useAppStore();
  const minutes = Math.max(1, Number(params.minutes) || 20);
  const [questions] = useState(() => {
    if (!bank) return [];
    const pool = params.shuffle === '0' ? playable(bank) : shuffle(playable(bank));
    return pool.slice(0, Math.max(1, Number(params.count) || pool.length));
  });
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<(number | null)[]>(() => questions.map(() => null));
  const [marked, setMarked] = useState<boolean[]>(() => questions.map(() => false));
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [startedAt] = useState(() => Date.now());
  const endsAt = startedAt + minutes * 60_000;
  const submitted = useRef(false);

  // Warn before closing the browser tab mid-test (web preview).
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onUnload = (e: BeforeUnloadEvent) => {
      if (!submitted.current) e.preventDefault();
    };
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, []);

  const q = questions[index];
  const go = (delta: number) => setIndex((i) => Math.min(questions.length - 1, Math.max(0, i + delta)));
  const pick = (i: number) => {
    if (!q || i >= q.options.length) return;
    setSelected((s) => s.map((v, j) => (j === index ? i : v)));
  };
  const toggleMark = () => setMarked((m) => m.map((v, j) => (j === index ? !v : v)));

  useSessionKeys({ pick, prev: () => go(-1), next: () => go(1), mark: toggleMark });

  const submit = async (timedOut: boolean) => {
    if (!bank || submitted.current) return;
    submitted.current = true;
    setSubmitting(true);
    const elapsed = Math.min((Date.now() - startedAt) / 1000, minutes * 60);
    const attempt = buildAttempt({ bank, mode: 'test', questions, selected, marked, durationSeconds: timedOut ? minutes * 60 : elapsed, timeLimitSeconds: minutes * 60 });
    await addAttempt(attempt);
    router.replace({ pathname: '/results/[id]', params: { id: attempt.id, timedOut: timedOut ? '1' : '0' } });
  };

  if (!bank || !questions.length) {
    return (
      <Screen title="Mock test" back>
        <EmptyState variant="card">
          <EmptyState.Header>
            <EmptyState.Title>{bank ? 'No questions available' : 'Bank not found'}</EmptyState.Title>
            <EmptyState.Description>{bank ? 'Every question needs a verified answer before it can be tested.' : 'It may have been deleted.'}</EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      </Screen>
    );
  }

  const answeredCount = selected.filter((s) => s !== null).length;
  const markedCount = marked.filter(Boolean).length;

  return (
    <Screen
      title={bank.title}
      subtitle={`Mock test · ${questions.length} questions`}
      back
      right={
        <View accessibilityLabel="Time remaining" className="rounded-lg bg-secondary px-2 py-1">
          <Countdown to={endsAt} units={minutes >= 60 ? ['hours', 'minutes', 'seconds'] : ['minutes', 'seconds']} variant="inline" size="sm" urgentBelow={60} onComplete={() => submit(true)} />
        </View>
      }
      footer={
        <View className="flex-row items-center gap-2">
          <Button variant="outline" size="icon" accessibilityLabel="Previous question" disabled={index === 0} onPress={() => go(-1)}>
            <ChevronLeftIcon size={18} />
          </Button>
          <Button variant="outline" size="icon" accessibilityLabel="Next question" disabled={index === questions.length - 1} onPress={() => go(1)}>
            <ChevronRightIcon size={18} />
          </Button>
          <Button className="flex-1" loading={submitting} onPress={() => setConfirmOpen(true)}>
            Submit test
          </Button>
        </View>
      }>
      <View className="gap-2">
        <View className="flex-row items-center justify-between">
          <Text size="sm" muted>{`Question ${index + 1} of ${questions.length}`}</Text>
          <Text size="sm" muted>{`${answeredCount} answered · ${markedCount} marked`}</Text>
        </View>
        <Progress value={(answeredCount / questions.length) * 100} size="sm" accessibilityLabel="Answered" />
      </View>

      <Text size="xl" weight="semibold" className="leading-8">
        {q.prompt}
      </Text>

      <View className="gap-2" accessibilityRole="radiogroup">
        {q.options.map((option, i) => (
          <OptionRow key={i} index={i} text={option} state={selected[index] === i ? 'selected' : 'idle'} onPress={() => pick(i)} />
        ))}
      </View>

      <View className="flex-row gap-2">
        <ToggleButton size="sm" selected={marked[index]} onSelectedChange={toggleMark} accessibilityLabel="Mark for review">
          {marked[index] ? '⚑ Marked for review' : '⚐ Mark for review'}
        </ToggleButton>
        {selected[index] !== null && (
          <Button variant="ghost" size="sm" onPress={() => setSelected((s) => s.map((v, j) => (j === index ? null : v)))}>
            Clear answer
          </Button>
        )}
      </View>

      <SectionTitle>{`Question grid · ${answeredCount}/${questions.length} answered`}</SectionTitle>
      <View className="flex-row flex-wrap gap-2">
        {questions.map((_, i) => {
          const isAnswered = selected[i] !== null;
          const isMarked = marked[i];
          const current = i === index;
          return (
            <ScaleOnPress key={i}>
            <Pressable
              onPress={() => setIndex(i)}
              accessibilityRole="button"
              accessibilityLabel={`Question ${i + 1}${isAnswered ? ', answered' : ', not answered'}${isMarked ? ', marked for review' : ''}`}
              className={`h-12 w-12 items-center justify-center rounded-xl border ${isAnswered ? 'border-primary bg-primary' : 'border-border bg-card'} ${isMarked ? 'border-2 border-dashed border-warning' : ''} ${current ? 'border-2 border-foreground' : ''} focus-visible:outline-2 focus-visible:outline-ring`}>
              <Text size="sm" weight="semibold" className={isAnswered ? 'text-primary-foreground' : ''}>
                {i + 1}
              </Text>
              {isMarked ? (
                <Text size="xs" className={`absolute -right-1 -top-2 ${isAnswered ? '' : ''}`}>
                  ⚑
                </Text>
              ) : null}
            </Pressable>
            </ScaleOnPress>
          );
        })}
      </View>
      <View className="flex-row flex-wrap gap-2">
        <Badge size="xs" variant="default">■ Answered</Badge>
        <Badge size="xs" variant="outline">□ Not answered</Badge>
        <Badge size="xs" variant="warning">⚑ Marked</Badge>
      </View>
      <Text size="xs" muted className="text-center">
        Keyboard: 1–9 or A–H to answer · ← → to move · M to mark
      </Text>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <Dialog.Content>
          <Dialog.Title>Submit test?</Dialog.Title>
          <Dialog.Description>
            {`${answeredCount} answered, ${questions.length - answeredCount} unanswered${markedCount ? `, ${markedCount} marked for review` : ''}. You can't change answers after submitting.`}
          </Dialog.Description>
          <Dialog.Footer className="justify-end">
            <Dialog.Close>
              <Button variant="outline">Keep going</Button>
            </Dialog.Close>
            <Button
              onPress={() => {
                setConfirmOpen(false);
                submit(false);
              }}>
              Submit
            </Button>
          </Dialog.Footer>
        </Dialog.Content>
      </Dialog>
    </Screen>
  );
}
