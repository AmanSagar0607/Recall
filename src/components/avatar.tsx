import { Text } from 'panelui-native/primitives/text';
import { Pressable, View } from 'react-native';

/** Preset avatar colours (soft background, strong initial). Index is stored in settings. */
export const AVATARS = [
  { bg: '#5967E2', fg: '#FFFFFF' },
  { bg: '#2A7A55', fg: '#FFFFFF' },
  { bg: '#B26A14', fg: '#FFFFFF' },
  { bg: '#B93F39', fg: '#FFFFFF' },
  { bg: '#7A4FC9', fg: '#FFFFFF' },
  { bg: '#1F7E8C', fg: '#FFFFFF' },
  { bg: '#C2447E', fg: '#FFFFFF' },
  { bg: '#3C3A35', fg: '#FFFFFF' },
] as const;

export function Avatar({ index, name, size = 44 }: { index: number; name: string; size?: number }) {
  const a = AVATARS[index] ?? AVATARS[0];
  const initial = name.trim().charAt(0).toUpperCase() || '·';
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: a.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Text weight="bold" style={{ color: a.fg, fontSize: size * 0.42, lineHeight: size * 0.5 }}>
        {initial}
      </Text>
    </View>
  );
}

export function AvatarPicker({ value, name, onChange }: { value: number; name: string; onChange: (i: number) => void }) {
  return (
    <View className="flex-row flex-wrap gap-4" accessibilityRole="radiogroup">
      {AVATARS.map((_, i) => (
        <Pressable
          key={i}
          accessibilityRole="radio"
          accessibilityLabel={`Avatar ${i + 1}`}
          accessibilityState={{ checked: value === i }}
          onPress={() => onChange(i)}
          className={`rounded-full p-1 ${value === i ? 'border-2 border-primary' : 'border-2 border-transparent'}`}>
          <Avatar index={i} name={name} size={56} />
        </Pressable>
      ))}
    </View>
  );
}
