/** The same colours as the web app. Lamp yellow means one thing only: this token is being called now. */
export const colors = {
  bg: '#F3F6FB',
  surface: '#FFFFFF',
  sunken: '#E9EEF6',
  line: '#D5DEEB',
  lineStrong: '#8493AA',
  text: '#15233D',
  muted: '#526179',
  ink: '#14275C',
  inkSoft: '#21397A',
  onInk: '#CBD6F2',
  primary: '#1F419B',
  primarySoft: '#E4EBFA',
  onPrimary: '#FFFFFF',
  lamp: '#FFC53D',
  lampSoft: '#FFF2CC',
  lampText: '#2F2000',
  ok: '#17663F',
  okSoft: '#DFF2E7',
  danger: '#AB2217',
  dangerSoft: '#FCE9E6',
};

/** One font file per weight: Android ignores fontWeight on custom fonts. */
export const fonts = {
  regular: 'Atkinson-Regular',
  medium: 'Atkinson-SemiBold',
  bold: 'Atkinson-Bold',
  heavy: 'Atkinson-ExtraBold',
};

/** Nastaliq for Urdu, the script people here learn to read in. */
export const urduFonts: Record<string, string> = {
  [fonts.regular]: 'Nastaliq-Regular',
  [fonts.medium]: 'Nastaliq-Bold',
  [fonts.bold]: 'Nastaliq-Bold',
  [fonts.heavy]: 'Nastaliq-Bold',
};

export const radius = { control: 12, card: 16 };
