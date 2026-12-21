import { Text } from 'panelui-native/primitives/text';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { motion } from '@/constants/tokens';
import { useColors } from '@/components/ui';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Animated score ring. `percent` is clamped to 0-100; the centre shows the label. */
export function ScoreRing({ percent, label, caption, size = 168, stroke = 14 }: { percent: number; label: string; caption?: string; size?: number; stroke?: number }) {
  const colors = useColors();
  const reduce = useReducedMotion();
  const progress = useSharedValue(0);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, percent));

  useEffect(() => {
    progress.value = reduce ? clamped / 100 : withTiming(clamped / 100, { duration: motion.ring, easing: Easing.bezier(0.2, 0.8, 0.2, 1) });
  }, [clamped, reduce, progress]);

  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: c * (1 - progress.value) }));
  const tone = clamped >= 70 ? colors.success : clamped >= 40 ? colors.warning : colors.destructive;

  return (
    <View style={{ width: size, height: size }} className="items-center justify-center self-center" accessibilityRole="image" accessibilityLabel={`Score ${Math.round(clamped)} percent`}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.border} strokeWidth={stroke} fill="none" />
        <AnimatedCircle cx={size / 2} cy={size / 2} r={r} stroke={tone} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} animatedProps={animatedProps} fill="none" />
      </Svg>
      <Text size="3xl" weight="bold" style={{ fontVariant: ['tabular-nums'] }}>
        {label}
      </Text>
      {caption ? (
        <Text size="xs" muted>
          {caption}
        </Text>
      ) : null}
    </View>
  );
}
