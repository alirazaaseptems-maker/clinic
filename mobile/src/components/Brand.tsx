import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { CLINIC_NAME } from '../api';
import { colors } from '../theme';
import { T } from './ui';

/** A lamp in an open doorway: we are open, come in. */
export function Brand({ onInk }: { onInk?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Svg width={34} height={34} viewBox="0 0 34 34">
        <Rect width={34} height={34} rx={9} fill={onInk ? '#FFFFFF' : colors.ink} />
        <Path d="M9 27V17a8 8 0 0 1 16 0v10" fill="none" stroke={onInk ? colors.ink : '#FFFFFF'} strokeWidth={3} strokeLinecap="round" />
        <Circle cx={17} cy={18} r={3.6} fill={colors.lamp} />
      </Svg>
      <T kind="h3" color={onInk ? '#FFFFFF' : colors.text}>{CLINIC_NAME}</T>
    </View>
  );
}
