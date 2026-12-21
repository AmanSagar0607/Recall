import { router } from 'expo-router';
import { Badge } from 'panelui-native/components/badge';
import { Button } from 'panelui-native/components/button';
import { EmptyState } from 'panelui-native/components/empty-state';
import { Item } from 'panelui-native/components/item';
import { BookIcon, ChevronRightIcon, PlusIcon } from 'panelui-native/icons';
import { Text } from 'panelui-native/primitives/text';
import { View } from 'react-native';

import { Stagger } from '@/components/motion';
import { Screen } from '@/components/ui';
import { bankStats, playable } from '@/lib/session';
import { useAppStore } from '@/lib/store';

export default function Library() {
  const { banks, attempts } = useAppStore();

  return (
    <Screen
      tabbed
      title="Library"
      subtitle={`${banks.length} question bank${banks.length === 1 ? '' : 's'}`}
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
            <EmptyState.Title>Your library is empty</EmptyState.Title>
            <EmptyState.Description>Import a document with multiple-choice questions to create your first bank.</EmptyState.Description>
          </EmptyState.Header>
          <EmptyState.Content>
            <Button onPress={() => router.push('/import')}>Import questions</Button>
          </EmptyState.Content>
        </EmptyState>
      ) : (
        <View className="gap-3">
          {banks.map((bank, n) => {
            const ready = playable(bank).length;
            const pending = bank.questions.length - ready;
            const stats = bankStats(bank.id, attempts);
            return (
              <Stagger key={bank.id} index={n}>
              <Item variant="outline" className="bg-card" onPress={() => router.push({ pathname: '/bank/[id]', params: { id: bank.id } })}>
                <Item.Media variant="icon">
                  <Text weight="bold" className="text-primary">
                    {bank.title.trim().charAt(0).toUpperCase() || '?'}
                  </Text>
                </Item.Media>
                <Item.Content>
                  <Item.Title numberOfLines={1}>{bank.title}</Item.Title>
                  <Item.Description numberOfLines={1}>
                    {bank.questions.length} questions{stats.attempts ? ` · best ${stats.bestPercent}%` : ''}
                  </Item.Description>
                  {pending > 0 && (
                    <View className="mt-1 flex-row">
                      <Badge variant="warning" size="sm">
                        {`${pending} need an answer`}
                      </Badge>
                    </View>
                  )}
                </Item.Content>
                <Item.Actions>
                  <ChevronRightIcon size={18} />
                </Item.Actions>
              </Item>
              </Stagger>
            );
          })}
        </View>
      )}
    </Screen>
  );
}
