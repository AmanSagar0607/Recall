import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

/** The Recall mark: gradient tile with a ring, a check and a dot. */
export function Logo({ size = 64 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 96 96" accessibilityRole="image" accessibilityLabel="Recall">
      <Defs>
        <LinearGradient id="recall-logo-g" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#6672EA" />
          <Stop offset="1" stopColor="#363FAE" />
        </LinearGradient>
      </Defs>
      <Rect width={96} height={96} rx={26} fill="url(#recall-logo-g)" />
      <Rect x={0.5} y={0.5} width={95} height={95} rx={25.5} fill="none" stroke="#fff" strokeOpacity={0.22} />
      <G fill="none" stroke="#fff" strokeWidth={6.5} strokeLinecap="round" strokeLinejoin="round">
        <Circle cx={48} cy={48} r={22} rotation={6} origin="48, 48" strokeDasharray="99.6 200" />
        <Path d="M40 49.5l6 6 11-12.5" />
      </G>
      <Circle cx={63.6} cy={32.4} r={4.2} fill="#fff" />
    </Svg>
  );
}
