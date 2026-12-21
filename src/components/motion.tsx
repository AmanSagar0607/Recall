import type { ReactNode } from 'react';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import type { StyleProp, ViewStyle } from 'react-native';

import { motion } from '@/constants/tokens';

/** Springs its child to 97% while a finger is down. Uses raw touch events, so the child keeps its own press handling. */
export function ScaleOnPress({ children, className, style, disabled }: { children: ReactNode; className?: string; style?: StyleProp<ViewStyle>; disabled?: boolean }) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const down = () => {
    if (!disabled) scale.set(withSpring(motion.pressScale, { damping: 14, stiffness: 260 }));
  };
  const up = () => {
    scale.set(withSpring(1, { damping: 14, stiffness: 260 }));
  };
  return (
    <Animated.View className={className} style={[animated, style]} onTouchStart={down} onTouchEnd={up} onTouchCancel={up}>
      {children}
    </Animated.View>
  );
}

/** Fades and slides a list item in. Only the first 8 items are staggered; reduced-motion is honoured by Reanimated. */
export function Stagger({ index, children, className }: { index: number; children: ReactNode; className?: string }) {
  return (
    <Animated.View className={className} entering={FadeInDown.delay(Math.min(index, 8) * motion.stagger).duration(320)}>
      {children}
    </Animated.View>
  );
}
