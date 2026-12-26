import { Languages } from 'lucide-react-native';
import { Pressable, Text } from 'react-native';
import { useLang } from '../lang';
import { colors, fonts } from '../theme';

/** Shows the language you'd switch to, written in that language. */
export function LangSwitch() {
  const { lang, setLang } = useLang();
  const toUrdu = lang === 'en';
  return (
    <Pressable accessibilityRole="button" onPress={() => setLang(toUrdu ? 'ur' : 'en')} style={{ flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 46, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.surface }}>
      <Languages size={19} color={colors.text} />
      <Text style={toUrdu ? { fontFamily: 'Nastaliq-Bold', fontSize: 15, lineHeight: 34, color: colors.text } : { fontFamily: fonts.medium, fontSize: 16, color: colors.text }}>{toUrdu ? 'اردو' : 'English'}</Text>
    </Pressable>
  );
}
