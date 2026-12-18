import { Button } from 'panelui-native/components/button';
import { Input } from 'panelui-native/components/input';
import { RadioGroup } from 'panelui-native/components/radio-group';
import { Textarea } from 'panelui-native/components/textarea';
import { PlusIcon, XIcon } from 'panelui-native/icons';
import { Text } from 'panelui-native/primitives/text';
import { useId, useState } from 'react';
import { View } from 'react-native';

import { letter } from '@/lib/parse/core';
import type { Question } from '@/lib/types';
import { MAX_OPTIONS, validateQuestion } from '@/lib/validate';

type Editable = Pick<Question, 'prompt' | 'options' | 'correctIndex' | 'explanation'>;

/** Inline editor for one question: text, options, the correct answer and an explanation. */
export function QuestionEditor({ value, onSave, onCancel }: { value: Editable; onSave: (next: Editable) => void; onCancel: () => void }) {
  const fieldId = useId();
  const [draft, setDraft] = useState<Editable>({ ...value, options: [...value.options] });
  const error = validateQuestion(draft);

  const setOption = (i: number, text: string) => setDraft((d) => ({ ...d, options: d.options.map((o, j) => (j === i ? text : o)) }));
  const removeOption = (i: number) =>
    setDraft((d) => ({
      ...d,
      options: d.options.filter((_, j) => j !== i),
      correctIndex: d.correctIndex === null ? null : d.correctIndex === i ? null : d.correctIndex > i ? d.correctIndex - 1 : d.correctIndex,
    }));

  return (
    <View className="gap-3">
      <Textarea id={`${fieldId}-prompt`} label="Question" value={draft.prompt} onChangeText={(prompt) => setDraft((d) => ({ ...d, prompt }))} autoGrow rows={2} maxRows={8} />
      <Text size="sm" weight="medium">
        Options
      </Text>
      {draft.options.map((option, i) => (
        <View key={i} className="flex-row items-center gap-2">
          <Text weight="semibold" className="w-5" muted>
            {letter(i)}
          </Text>
          <Input id={`${fieldId}-option-${i}`} containerClassName="flex-1" value={option} onChangeText={(t) => setOption(i, t)} accessibilityLabel={`Option ${letter(i)}`} />
          <Button variant="ghost" size="icon" accessibilityLabel={`Remove option ${letter(i)}`} disabled={draft.options.length <= 2} onPress={() => removeOption(i)}>
            <XIcon size={16} />
          </Button>
        </View>
      ))}
      {draft.options.length < MAX_OPTIONS && (
        <Button variant="outline" size="sm" startContent={<PlusIcon size={14} />} onPress={() => setDraft((d) => ({ ...d, options: [...d.options, ''] }))}>
          Add option
        </Button>
      )}

      <Text size="sm" weight="medium">
        Correct answer
      </Text>
      <RadioGroup
        orientation="horizontal"
        value={draft.correctIndex === null ? undefined : String(draft.correctIndex)}
        onValueChange={(v) => setDraft((d) => ({ ...d, correctIndex: Number(v) }))}
        className="flex-wrap gap-3">
        {draft.options.map((_, i) => (
          <RadioGroup.Item key={i} value={String(i)} label={letter(i)} />
        ))}
      </RadioGroup>
      {draft.correctIndex === null && (
        <Text size="xs" className="text-warning-foreground">
          No answer selected. The question is saved but left out of practice and tests until you choose one.
        </Text>
      )}

      <Textarea id={`${fieldId}-explanation`} label="Explanation (optional)" value={draft.explanation ?? ''} onChangeText={(explanation) => setDraft((d) => ({ ...d, explanation }))} autoGrow rows={2} maxRows={6} />

      {error && (
        <Text size="sm" className="text-destructive-foreground">
          {error}
        </Text>
      )}
      <View className="flex-row gap-2">
        <Button className="flex-1" disabled={!!error} onPress={() => onSave(draft)}>
          Save changes
        </Button>
        <Button className="flex-1" variant="outline" onPress={onCancel}>
          Cancel
        </Button>
      </View>
    </View>
  );
}
