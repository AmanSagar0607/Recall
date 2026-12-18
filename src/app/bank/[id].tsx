import { router, useLocalSearchParams } from 'expo-router';
import { Badge } from 'panelui-native/components/badge';
import { Button } from 'panelui-native/components/button';
import { Card } from 'panelui-native/components/card';
import { Chip } from 'panelui-native/components/chip';
import { EmptyState } from 'panelui-native/components/empty-state';
import { Input } from 'panelui-native/components/input';
import { NumberInput } from 'panelui-native/components/number-input';
import { Switch } from 'panelui-native/components/switch';
import { useToast } from 'panelui-native/components/toast';
import { BookmarkIcon, PencilIcon, PlayIcon, TimerIcon, TrashIcon } from 'panelui-native/icons';
import { Text } from 'panelui-native/primitives/text';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { QuestionEditor } from '@/components/question-editor';
import { Screen, SectionTitle, Stat, confirmAsync, useColors } from '@/components/ui';
import { letter } from '@/lib/parse/core';
import { bankStats, playable, selectQuestions, type PracticeScope } from '@/lib/session';
import { useAppStore, useBank } from '@/lib/store';
import { cleanQuestion } from '@/lib/validate';

const PAGE = 25;
type ListFilter = 'all' | 'unanswered' | 'bookmarked';

export default function BankScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const bank = useBank(id);
  const { attempts, bookmarks, settings, saveBank, deleteBank, toggleBookmark } = useAppStore();
  const { toast } = useToast();
  const colors = useColors();
  const [scope, setScope] = useState<PracticeScope>('all');
  const [count, setCount] = useState<number | null>(null);
  const [minutes, setMinutes] = useState(settings.defaultTestMinutes);
  const [shuffleTest, setShuffleTest] = useState(settings.shuffleTests);
  const [renaming, setRenaming] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [filter, setFilter] = useState<ListFilter>('all');
  const [visible, setVisible] = useState(PAGE);

  if (!bank) {
    return (
      <Screen title="Question bank" back>
        <EmptyState variant="card">
          <EmptyState.Header>
            <EmptyState.Title>Bank not found</EmptyState.Title>
            <EmptyState.Description>It may have been deleted.</EmptyState.Description>
          </EmptyState.Header>
          <EmptyState.Content>
            <Button onPress={() => router.replace('/library')}>Go to library</Button>
          </EmptyState.Content>
        </EmptyState>
      </Screen>
    );
  }

  const ready = playable(bank);
  const stats = bankStats(bank.id, attempts);
  const scopes: { key: PracticeScope; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'unseen', label: 'Not attempted' },
    { key: 'incorrect', label: 'Got wrong' },
    { key: 'bookmarked', label: 'Bookmarked' },
  ];
  const scopeCount = (s: PracticeScope) => selectQuestions(bank, s, bookmarks, attempts).length;
  const testCount = Math.min(count ?? settings.defaultTestCount, ready.length);

  const listed = bank.questions.filter((q) => (filter === 'unanswered' ? q.correctIndex === null : filter === 'bookmarked' ? bookmarks.has(q.id) : true));

  const rename = async () => {
    if (!titleDraft.trim()) return;
    await saveBank({ ...bank, title: titleDraft.trim(), updatedAt: new Date().toISOString() });
    setRenaming(false);
  };

  const remove = async () => {
    if (await confirmAsync('Delete this bank?', `“${bank.title}” and its ${bank.questions.length} questions will be deleted from this device. Past results stay in History.`, 'Delete', true)) {
      await deleteBank(bank.id);
      toast.show({ label: 'Question bank deleted' });
      router.replace('/library');
    }
  };

  return (
    <Screen
      title={bank.title}
      subtitle={`${bank.questions.length} questions · ${bank.sourceName}`}
      back
      right={
        <Button
          variant="ghost"
          size="icon"
          accessibilityLabel="Rename bank"
          onPress={() => {
            setTitleDraft(bank.title);
            setRenaming((r) => !r);
          }}>
          <PencilIcon size={18} />
        </Button>
      }>
      {renaming && (
        <View className="flex-row items-end gap-2">
          <Input id="bank-title" containerClassName="flex-1" label="Title" value={titleDraft} onChangeText={setTitleDraft} onSubmitEditing={rename} autoFocus />
          <Button onPress={rename}>Save</Button>
        </View>
      )}

      <View className="flex-row flex-wrap gap-3">
        <Stat value={ready.length} label="Ready to use" />
        <Stat value={stats.attempts} label="Sessions" />
        <Stat value={stats.bestPercent === null ? '—' : `${stats.bestPercent}%`} label="Best score" tone="success" />
      </View>
      {ready.length < bank.questions.length && (
        <Text size="sm" className="text-warning-foreground">
          {`${bank.questions.length - ready.length} question(s) have no verified answer and are left out of sessions. Filter “Needs answer” below to fix them.`}
        </Text>
      )}

      <SectionTitle>Practice</SectionTitle>
      <Card>
        <Card.Content className="gap-3 pt-5">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {scopes.map((s) => (
              <Chip key={s.key} selected={scope === s.key} onPress={() => setScope(s.key)}>
                {`${s.label} · ${scopeCount(s.key)}`}
              </Chip>
            ))}
          </ScrollView>
          <Text size="sm" muted>
            One question at a time with instant feedback and explanations.
          </Text>
        </Card.Content>
        <Card.Footer>
          <Button fullWidth startContent={<PlayIcon size={16} />} disabled={!scopeCount(scope)} onPress={() => router.push({ pathname: '/practice/[id]', params: { id: bank.id, scope } })}>
            {scopeCount(scope) ? `Practice ${scopeCount(scope)} questions` : 'No questions in this set'}
          </Button>
        </Card.Footer>
      </Card>

      <SectionTitle>Mock test</SectionTitle>
      <Card>
        <Card.Content className="gap-4 pt-5">
          <NumberInput label="Questions" value={testCount} min={1} max={Math.max(1, ready.length)} step={1} onValueChange={setCount} description={`Up to ${ready.length} available`} />
          <NumberInput label="Duration (minutes)" value={minutes} min={1} max={300} step={5} onValueChange={setMinutes} />
          <View className="flex-row items-center justify-between">
            <Text>Shuffle questions</Text>
            <Switch value={shuffleTest} onValueChange={setShuffleTest} accessibilityLabel="Shuffle test questions" />
          </View>
          <Text size="xs" muted>
            No feedback until you submit. Correct +1, incorrect −0.5, unanswered 0.
          </Text>
        </Card.Content>
        <Card.Footer>
          <Button
            fullWidth
            variant="outline"
            startContent={<TimerIcon size={16} />}
            disabled={!ready.length}
            onPress={() => router.push({ pathname: '/test/[id]', params: { id: bank.id, count: String(testCount), minutes: String(minutes), shuffle: shuffleTest ? '1' : '0' } })}>
            {`Start ${testCount}-question test · ${minutes} min`}
          </Button>
        </Card.Footer>
      </Card>

      <SectionTitle>Questions</SectionTitle>
      <View className="flex-row flex-wrap gap-2">
        <Chip selected={filter === 'all'} onPress={() => setFilter('all')}>
          {`All · ${bank.questions.length}`}
        </Chip>
        <Chip selected={filter === 'unanswered'} onPress={() => setFilter('unanswered')}>
          {`Needs answer · ${bank.questions.length - ready.length}`}
        </Chip>
        <Chip selected={filter === 'bookmarked'} onPress={() => setFilter('bookmarked')}>
          {`Bookmarked · ${bank.questions.filter((q) => bookmarks.has(q.id)).length}`}
        </Chip>
      </View>
      {listed.length === 0 && (
        <Text muted className="py-4 text-center">
          No questions here.
        </Text>
      )}
      {listed.slice(0, visible).map((q, i) => (
        <Card key={q.id}>
          <Card.Content className="gap-2 pt-5">
            {editing === q.id ? (
              <QuestionEditor
                value={q}
                onCancel={() => setEditing(null)}
                onSave={async (next) => {
                  await saveBank({ ...bank, updatedAt: new Date().toISOString(), questions: bank.questions.map((x) => (x.id === q.id ? cleanQuestion({ ...x, ...next }) : x)) });
                  setEditing(null);
                }}
              />
            ) : (
              <>
                <View className="flex-row items-start gap-2">
                  <Text weight="bold" muted>
                    {q.number !== null ? `Q${q.number}` : `#${i + 1}`}
                  </Text>
                  <Text className="flex-1" numberOfLines={3}>
                    {q.prompt}
                  </Text>
                </View>
                <View className="flex-row items-center gap-2">
                  {q.correctIndex === null ? (
                    <Badge size="xs" variant="warning">
                      ? Needs answer
                    </Badge>
                  ) : (
                    <Text size="sm" muted numberOfLines={1} className="flex-1">
                      {`Answer ${letter(q.correctIndex)}: ${q.options[q.correctIndex]}`}
                    </Text>
                  )}
                  <View className="ml-auto flex-row">
                    <Button variant="ghost" size="icon" accessibilityLabel={bookmarks.has(q.id) ? 'Remove bookmark' : 'Bookmark'} onPress={() => toggleBookmark(q.id, bank.id)}>
                      <BookmarkIcon size={16} color={bookmarks.has(q.id) ? colors.foreground : colors.muted} fill={bookmarks.has(q.id) ? colors.foreground : 'none'} />
                    </Button>
                    <Button variant="ghost" size="icon" accessibilityLabel="Edit question" onPress={() => setEditing(q.id)}>
                      <PencilIcon size={16} />
                    </Button>
                  </View>
                </View>
              </>
            )}
          </Card.Content>
        </Card>
      ))}
      {listed.length > visible && (
        <Button variant="outline" onPress={() => setVisible((v) => v + PAGE)}>
          {`Show more (${listed.length - visible} left)`}
        </Button>
      )}

      <Button variant="ghost" className="mt-4" startContent={<TrashIcon size={16} />} labelClassName="text-destructive-foreground" onPress={remove}>
        Delete question bank
      </Button>
    </Screen>
  );
}
