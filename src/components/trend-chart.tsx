import { Text } from 'panelui-native/primitives/text';
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import { useColors } from '@/components/ui';

const H = 140;
const PAD = { top: 12, bottom: 12, left: 30, right: 10 };

/** Score trend over time. `points` are percentages, oldest first. */
export function TrendChart({ points }: { points: number[] }) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const innerW = Math.max(0, width - PAD.left - PAD.right);
  const innerH = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
  const y = (v: number) => PAD.top + innerH - (Math.max(0, Math.min(100, v)) / 100) * innerH;
  const line = points.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const area = points.length > 1 ? `${line} L${x(points.length - 1).toFixed(1)} ${PAD.top + innerH} L${x(0).toFixed(1)} ${PAD.top + innerH} Z` : '';
  const last = points[points.length - 1];

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessibilityRole="image" accessibilityLabel={`Score trend over the last ${points.length} sessions, latest ${last} percent`}>
      {width > 0 && (
        <Svg width={width} height={H}>
          <Defs>
            <LinearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.primary} stopOpacity={0.28} />
              <Stop offset="1" stopColor={colors.primary} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          {[0, 50, 100].map((g) => (
            <Line key={g} x1={PAD.left} x2={width - PAD.right} y1={y(g)} y2={y(g)} stroke={colors.border} strokeWidth={1} strokeDasharray={g === 0 ? undefined : '3 4'} />
          ))}
          {area ? <Path d={area} fill="url(#trend-fill)" /> : null}
          {points.length > 1 ? <Path d={line} stroke={colors.primary} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
          {points.map((v, i) => (
            <Circle key={i} cx={x(i)} cy={y(v)} r={i === points.length - 1 ? 5 : 3.5} fill={i === points.length - 1 ? colors.primary : colors.background} stroke={colors.primary} strokeWidth={2} />
          ))}
        </Svg>
      )}
      {width > 0 &&
        [0, 50, 100].map((g) => (
          <Text key={g} size="xs" muted style={{ position: 'absolute', left: 0, top: y(g) - 8, width: PAD.left - 6, textAlign: 'right', fontVariant: ['tabular-nums'] }}>
            {g}
          </Text>
        ))}
    </View>
  );
}
