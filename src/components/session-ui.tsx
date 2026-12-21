import { Item } from 'panelui-native/components/item';
import { CheckIcon, XIcon } from 'panelui-native/icons';
import { Text } from 'panelui-native/primitives/text';
import { useEffect, useEffectEvent } from 'react';
import { Platform, View } from 'react-native';

import { ScaleOnPress } from '@/components/motion';
import { letter } from '@/lib/parse/core';

export type OptionState = 'idle' | 'selected' | 'correct' | 'wrong' | 'answer' | 'dimmed';

const ROW: Record<OptionState, string> = {
  idle: 'min-h-[68px] rounded-2xl bg-card',
  selected: 'min-h-[68px] rounded-2xl border-2 border-primary bg-primary/10',
  correct: 'min-h-[68px] rounded-2xl border-2 border-success bg-success-soft',
  wrong: 'min-h-[68px] rounded-2xl border-2 border-destructive bg-destructive-soft',
  answer: 'min-h-[68px] rounded-2xl border-2 border-dashed border-success bg-card',
  dimmed: 'min-h-[68px] rounded-2xl bg-card opacity-60',
};

const TAG: Partial<Record<OptionState, string>> = {
  selected: 'Selected',
  correct: 'Correct',
  wrong: 'Your answer',
  answer: 'Correct answer',
};

/** One answer option. States carry an icon and a text tag, so they never rely on colour alone. */
export function OptionRow({ index, text, state, onPress, disabled }: { index: number; text: string; state: OptionState; onPress?: () => void; disabled?: boolean }) {
  const tag = TAG[state];
  return (
    <ScaleOnPress disabled={disabled || !onPress}>
    <Item
      variant="outline"
      className={`${ROW[state]} focus-visible:outline-2 focus-visible:outline-ring`}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ checked: state === 'selected' || state === 'correct' || state === 'wrong', disabled }}
      accessibilityLabel={`Option ${letter(index)}: ${text}${tag ? `, ${tag}` : ''}`}>
      <Item.Media>
        <View className={`h-8 w-8 items-center justify-center rounded-full ${state === 'correct' || state === 'answer' ? 'bg-success' : state === 'wrong' ? 'bg-destructive' : state === 'selected' ? 'bg-primary' : 'bg-secondary'}`}>
          {state === 'correct' || state === 'answer' ? (
            <CheckIcon size={16} color="#fff" strokeWidth={3} />
          ) : state === 'wrong' ? (
            <XIcon size={16} color="#fff" strokeWidth={3} />
          ) : (
            <Text size="sm" weight="bold" className={state === 'selected' ? 'text-primary-foreground' : ''}>
              {letter(index)}
            </Text>
          )}
        </View>
      </Item.Media>
      <Item.Content>
        <Text size="lg">{text}</Text>
        {tag ? (
          <Text size="xs" weight="semibold" className={state === 'wrong' ? 'text-destructive-foreground' : state === 'selected' ? '' : 'text-success-foreground'}>
            {tag}
          </Text>
        ) : null}
      </Item.Content>
    </Item>
    </ScaleOnPress>
  );
}

/** Web keyboard shortcuts: 1–9 / A–H pick an option, ← → move, S bookmarks, M marks for review. Ignored while typing. */
export function useSessionKeys(handlers: { pick?: (i: number) => void; prev?: () => void; next?: () => void; bookmark?: () => void; mark?: () => void }) {
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (/^[1-9]$/.test(key)) handlers.pick?.(Number(key) - 1);
    else if (/^[a-h]$/.test(key)) handlers.pick?.(key.charCodeAt(0) - 97);
    else if (key === 'arrowleft') handlers.prev?.();
    else if (key === 'arrowright') handlers.next?.();
    else if (key === 's') handlers.bookmark?.();
    else if (key === 'm') handlers.mark?.();
    else return;
    e.preventDefault();
  });
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const listener = (e: KeyboardEvent) => onKey(e);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);
}
