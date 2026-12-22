import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { Alert } from 'panelui-native/components/alert';
import { Badge } from 'panelui-native/components/badge';
import { Button } from 'panelui-native/components/button';
import { Card } from 'panelui-native/components/card';
import { Chip } from 'panelui-native/components/chip';
import { Input } from 'panelui-native/components/input';
import { Loader } from 'panelui-native/components/loader';
import { Textarea } from 'panelui-native/components/textarea';
import { useToast } from 'panelui-native/components/toast';
import { CheckIcon, FileIcon, PencilIcon, TrashIcon, UploadIcon } from 'panelui-native/icons';
import { Text } from 'panelui-native/primitives/text';
import { useState } from 'react';
import { View } from 'react-native';

import { QuestionEditor } from '@/components/question-editor';
import { Screen, confirmAsync } from '@/components/ui';
import { letter, uid, type Issue, type ParsedQuestion, type ParseResult } from '@/lib/parse/core';
import { MAX_FILE_BYTES, PICKER_TYPES, parseFile, parsePastedText, readPickedFile } from '@/lib/parse/files';
import { useAppStore } from '@/lib/store';
import { cleanQuestion, validateQuestion } from '@/lib/validate';

type Phase = 'pick' | 'parsing' | 'preview';
const PAGE = 25;
const ANSWER_ISSUES: Issue['kind'][] = ['missing', 'conflict', 'invalid', 'ambiguous'];

export default function ImportScreen() {
  const { saveBank } = useAppStore();
  const { toast } = useToast();
  const [phase, setPhase] = useState<Phase>('pick');
  const [error, setError] = useState<string | null>(null);
  const [pasted, setPasted] = useState('');
  const [result, setResult] = useState<ParseResult | null>(null);
  const [questions, setQuestions] = useState<ParsedQuestion[]>([]);
  const [title, setTitle] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [onlyIssues, setOnlyIssues] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [visible, setVisible] = useState(PAGE);
  const [saving, setSaving] = useState(false);

  const showPreview = (parsed: ParseResult, name: string) => {
    setResult(parsed);
    setQuestions(parsed.questions);
    setSourceName(name);
    setTitle(parsed.suggestedTitle ?? name.replace(/\.[^.]+$/, ''));
    setOnlyIssues(parsed.questions.some((q) => q.issues.length > 0));
    setVisible(PAGE);
    setPhase('preview');
  };

  const pickFile = async () => {
    setError(null);
    const picked = await DocumentPicker.getDocumentAsync({ type: PICKER_TYPES, copyToCacheDirectory: true, multiple: false });
    if (picked.canceled || !picked.assets[0]) return;
    const asset = picked.assets[0];
    if (asset.size != null && asset.size > MAX_FILE_BYTES) {
      setError('This file is larger than 10 MB. Split it into smaller files and import them one at a time.');
      return;
    }
    setPhase('parsing');
    try {
      const bytes = await readPickedFile(asset);
      showPreview(await parseFile(asset.name, asset.mimeType, bytes), asset.name);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The file could not be read.');
      setPhase('pick');
    }
  };

  const parsePaste = () => {
    setError(null);
    try {
      showPreview(parsePastedText(pasted), 'Pasted text');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The text could not be parsed.');
    }
  };

  const updateQuestion = (id: string, patch: Partial<ParsedQuestion>) =>
    setQuestions((qs) =>
      qs.map((q) => {
        if (q.id !== id) return q;
        const next = { ...q, ...patch };
        // A user decision resolves answer issues; structure issues are recomputed.
        const issues = next.issues.filter((i) => !(next.correctIndex !== null && ANSWER_ISSUES.includes(i.kind)) && i.kind !== 'few-options');
        if (next.options.filter((o) => o.trim()).length < 2) issues.push({ kind: 'few-options', message: 'Fewer than 2 options' });
        if (next.correctIndex === null && !issues.some((i) => ANSWER_ISSUES.includes(i.kind))) issues.push({ kind: 'missing', message: 'No answer — choose the correct option' });
        return { ...next, issues, answerSource: patch.correctIndex !== undefined && patch.correctIndex !== q.correctIndex ? 'manual' : next.answerSource };
      }),
    );

  const counts = {
    total: questions.length,
    ready: questions.filter((q) => q.correctIndex !== null && !validateQuestion(q)).length,
    missing: questions.filter((q) => q.issues.some((i) => i.kind === 'missing')).length,
    conflicts: questions.filter((q) => q.issues.some((i) => i.kind === 'conflict')).length,
    other: questions.filter((q) => q.issues.some((i) => i.kind === 'invalid' || i.kind === 'ambiguous' || i.kind === 'few-options')).length,
  };
  const flagged = questions.filter((q) => q.issues.length > 0 || validateQuestion(q));
  const shown = onlyIssues ? flagged : questions;

  const save = async () => {
    const invalid = questions.filter((q) => validateQuestion(q));
    if (!title.trim()) return setError('Give the question bank a title.');
    if (!questions.length) return setError('There are no questions to save.');
    if (invalid.length) {
      setOnlyIssues(true);
      return setError(`${invalid.length} question(s) are incomplete (empty text or fewer than 2 options). Fix or delete them before saving.`);
    }
    const unanswered = questions.filter((q) => q.correctIndex === null).length;
    if (unanswered) {
      const ok = await confirmAsync(
        'Some answers are unverified',
        `${unanswered} question(s) have no confirmed answer. They will be saved but left out of practice and tests until you set an answer.`,
        'Save anyway',
      );
      if (!ok) return;
    }
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const bank = { id: uid('bank'), title: title.trim(), sourceName, createdAt: now, updatedAt: now, questions: questions.map(cleanQuestion) };
      await saveBank(bank);
      toast.show({ variant: 'success', label: 'Question bank saved', description: `${bank.questions.length} questions in “${bank.title}”` });
      router.replace({ pathname: '/bank/[id]', params: { id: bank.id } });
    } catch (e) {
      setError(`Saving failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setSaving(false);
    }
  };

  if (phase === 'parsing') {
    return (
      <Screen title="Import" back>
        <View className="items-center gap-4 py-24">
          <Loader variant="bar-cascade" label="Reading document" />
          <Text muted>Reading and parsing on this device…</Text>
        </View>
      </Screen>
    );
  }

  if (phase === 'pick' || !result) {
    return (
      <Screen title="Import questions" subtitle="Files are read on this device and never uploaded" back>
        {error && (
          <Alert variant="destructive">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>Import failed</Alert.Title>
              <Alert.Description>{error}</Alert.Description>
            </Alert.Content>
          </Alert>
        )}
        <Card>
          <Card.Header className="items-center">
            <View className="mb-2 h-14 w-14 items-center justify-center rounded-2xl bg-secondary">
              <UploadIcon size={26} />
            </View>
            <Card.Title>Choose a document</Card.Title>
            <Card.Description className="text-center">PDF · DOCX · ODT · XLSX · CSV · TXT</Card.Description>
          </Card.Header>
          <Card.Footer>
            <Button fullWidth startContent={<FileIcon size={16} />} onPress={pickFile}>
              Browse files
            </Button>
          </Card.Footer>
        </Card>

        <Card>
          <Card.Header>
            <Card.Title size="base">Or paste text</Card.Title>
            <Card.Description>Numbered questions with options. Answers inline (“Answer: B”) or as a key at the end (“1. B 2. C”). In Word files, a correct option in bold, colour or highlight is picked up automatically.</Card.Description>
          </Card.Header>
          <Card.Content>
            <Textarea id="import-paste" value={pasted} onChangeText={setPasted} rows={6} maxRows={14} autoGrow placeholder={'1. What is 2 + 2?\nA) 3\nB) 4\nC) 5\nD) 6\n\nAnswer key\n1. B'} accessibilityLabel="Paste questions" />
          </Card.Content>
          <Card.Footer>
            <Button fullWidth variant="outline" disabled={!pasted.trim()} onPress={parsePaste}>
              Parse text
            </Button>
          </Card.Footer>
        </Card>

        <Text size="xs" muted>
          Spreadsheets: use columns like Number, Question, Option A–D, Answer, Explanation. A second sheet with Number + Answer is used as an answer key. Scanned PDFs (images) are not supported — Recall has no OCR.
        </Text>
      </Screen>
    );
  }

  return (
    <Screen
      title="Review import"
      subtitle={sourceName}
      back
      footer={
        <View className="flex-row gap-2">
          <Button variant="outline" onPress={() => setPhase('pick')}>
            Start over
          </Button>
          <Button className="flex-1" loading={saving} startContent={<CheckIcon size={16} />} onPress={save}>
            {`Save ${questions.length} questions`}
          </Button>
        </View>
      }>
      {error && (
        <Alert variant="destructive">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Description>{error}</Alert.Description>
          </Alert.Content>
        </Alert>
      )}

      <Input id="import-title" label="Bank title" value={title} onChangeText={setTitle} />

      <Card>
        <Card.Content className="gap-3 pt-6">
          <View className="flex-row flex-wrap gap-2">
            <Badge variant="secondary">{`${counts.total} questions`}</Badge>
            <Badge variant="success">{`✓ ${counts.ready} ready`}</Badge>
            {counts.missing > 0 && <Badge variant="warning">{`? ${counts.missing} missing answer`}</Badge>}
            {counts.conflicts > 0 && <Badge variant="destructive">{`! ${counts.conflicts} conflict`}</Badge>}
            {counts.other > 0 && <Badge variant="warning">{`⚠ ${counts.other} to check`}</Badge>}
          </View>
          <Text size="sm" muted>
            {result.keyDetected
              ? `Answer key detected: ${result.keyEntries} entries${result.unmatchedKeyNumbers.length ? ` (no question for ${result.unmatchedKeyNumbers.slice(0, 8).join(', ')}${result.unmatchedKeyNumbers.length > 8 ? '…' : ''})` : ''}.`
              : 'No separate answer key found; answers come from inline “Answer:” lines or marked options.'}
          </Text>
        </Card.Content>
      </Card>

      {result.warnings.map((w) => (
        <Alert key={w} variant="warning">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Description>{w}</Alert.Description>
          </Alert.Content>
        </Alert>
      ))}

      <View className="flex-row gap-2">
        <Chip selected={!onlyIssues} onPress={() => setOnlyIssues(false)}>
          {`All (${questions.length})`}
        </Chip>
        <Chip selected={onlyIssues} onPress={() => setOnlyIssues(true)}>
          {`Needs attention (${flagged.length})`}
        </Chip>
      </View>

      {shown.length === 0 && (
        <Text muted className="py-6 text-center">
          Nothing needs attention. Every question has a verified answer.
        </Text>
      )}

      {shown.slice(0, visible).map((q) => (
        <Card key={q.id}>
          <Card.Content className="gap-3 pt-5">
            {editing === q.id ? (
              <QuestionEditor
                value={q}
                onCancel={() => setEditing(null)}
                onSave={(next) => {
                  updateQuestion(q.id, next);
                  setEditing(null);
                }}
              />
            ) : (
              <PreviewQuestion
                q={q}
                onEdit={() => setEditing(q.id)}
                onDelete={() => setQuestions((qs) => qs.filter((x) => x.id !== q.id))}
                onPick={(i) => updateQuestion(q.id, { correctIndex: i })}
              />
            )}
          </Card.Content>
        </Card>
      ))}
      {shown.length > visible && (
        <Button variant="outline" onPress={() => setVisible((v) => v + PAGE)}>
          {`Show more (${shown.length - visible} left)`}
        </Button>
      )}
    </Screen>
  );
}

const SOURCE_LABEL = { inline: 'Given with question', key: 'From answer key', both: 'Question + key agree', manual: 'Set by you' } as const;

function PreviewQuestion({ q, onEdit, onDelete, onPick }: { q: ParsedQuestion; onEdit: () => void; onDelete: () => void; onPick: (i: number) => void }) {
  const structural = validateQuestion(q);
  const needsAnswer = q.correctIndex === null;
  return (
    <>
      <View className="flex-row flex-wrap items-center gap-2">
        <Text weight="bold" muted>
          {q.number !== null ? `Q${q.number}` : 'Q'}
        </Text>
        {q.answerSource && (
          <Badge size="xs" variant="secondary">
            {SOURCE_LABEL[q.answerSource]}
          </Badge>
        )}
        {q.issues.map((issue, i) => (
          <Badge key={i} size="xs" variant={issue.kind === 'conflict' ? 'destructive' : 'warning'}>
            {issue.kind === 'conflict' ? '! Conflict' : issue.kind === 'missing' ? '? No answer' : issue.kind === 'few-options' ? '⚠ Options' : '⚠ Check answer'}
          </Badge>
        ))}
      </View>
      <Text weight="medium">{q.prompt || '(empty question)'}</Text>
      <View className="gap-1.5">
        {q.options.map((o, i) => {
          const isAnswer = q.correctIndex === i;
          return (
            <Button
              key={i}
              variant={isAnswer ? 'secondary' : 'ghost'}
              size="sm"
              className="h-auto justify-start py-2"
              labelClassName="flex-1 text-left"
              accessibilityLabel={`Option ${letter(i)}: ${o}${isAnswer ? ', marked correct' : ''}. ${needsAnswer ? 'Press to set as answer' : ''}`}
              onPress={needsAnswer ? () => onPick(i) : undefined}
              startContent={
                <View className={`h-6 w-6 items-center justify-center rounded-full ${isAnswer ? 'bg-success' : 'bg-secondary'}`}>
                  {isAnswer ? <CheckIcon size={14} color="#fff" /> : <Text size="xs" weight="semibold">{letter(i)}</Text>}
                </View>
              }>
              {o || '(empty option)'}
            </Button>
          );
        })}
      </View>
      {q.issues.map((issue, i) => (
        <Text key={i} size="xs" className={issue.kind === 'conflict' ? 'text-destructive-foreground' : 'text-warning-foreground'}>
          {issue.message}
        </Text>
      ))}
      {needsAnswer && !structural && (
        <Text size="xs" muted>
          Tap the correct option to confirm it, or edit the question.
        </Text>
      )}
      {q.explanation ? (
        <Text size="sm" muted>
          Explanation: {q.explanation}
        </Text>
      ) : null}
      <View className="flex-row justify-end gap-1">
        <Button variant="ghost" size="sm" startContent={<PencilIcon size={14} />} onPress={onEdit}>
          Edit
        </Button>
        <Button variant="ghost" size="sm" startContent={<TrashIcon size={14} />} onPress={onDelete}>
          Delete
        </Button>
      </View>
    </>
  );
}
