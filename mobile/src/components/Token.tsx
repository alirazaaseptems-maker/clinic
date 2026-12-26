import { t } from '../lang';
import { Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, fonts } from '../theme';
import { T } from './ui';

const W = 100;
const TEETH = 7;

/** The paper number a clinic hands you, with a torn edge. Lit only while that token is being called. */
export function Slip({ no, lit, label }: { no: number | null; lit?: boolean; label?: string }) {
  const bg = lit ? colors.lamp : colors.ink;
  const fg = lit ? colors.lampText : '#FFFFFF';
  const r = W / TEETH / 2;
  const edge = Array.from({ length: TEETH }, () => `a${r} ${r} 0 0 1 ${-2 * r} 0`).join('');
  return (
    <View accessible accessibilityLabel={`${t('Token')} ${no ?? ''}`} style={{ width: W }}>
      <View style={{ backgroundColor: bg, borderTopLeftRadius: 12, borderTopRightRadius: 12, alignItems: 'center', paddingTop: 10, paddingBottom: 2 }}>
        <T kind="small" color={fg} style={{ textAlign: 'center' }}>{label ?? t('Token')}</T>
        <Text style={{ fontFamily: fonts.heavy, fontSize: 48, lineHeight: 54, letterSpacing: -1.5, color: fg }}>{no ?? '–'}</Text>
      </View>
      <Svg width={W} height={r + 1} viewBox={`0 0 ${W} ${r + 1}`} style={{ marginTop: -1 }}><Path d={`M0 0H${W}V1${edge}Z`} fill={bg} /></Svg>
    </View>
  );
}

export function Token({ no, lit }: { no: number | null; lit?: boolean }) {
  return (
    <View accessible accessibilityLabel={`${t('Token')} ${no ?? ''}`} style={{ minWidth: 46, height: 46, paddingHorizontal: 8, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: lit ? colors.lamp : colors.sunken }}>
      <Text style={{ fontFamily: fonts.heavy, fontSize: 19, color: lit ? colors.lampText : colors.text }}>{no ?? '–'}</Text>
    </View>
  );
}
