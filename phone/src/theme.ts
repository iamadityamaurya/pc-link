import { useColorScheme } from 'react-native';
export const ORANGE = '#ff5a1f';
export const SKY = '#a9d6ff';
export const DARK = '#17110e'; // text on orange and sky, in both themes
const light = { bg: '#ffffff', card: '#f2eeeb', ink: DARK, soft: '#6b605a', line: '#ddd4ce', act: DARK, onAct: '#ffffff', cord: ORANGE };
const dark: typeof light = { bg: '#120d0b', card: '#241b17', ink: '#fff4ee', soft: '#b8aaa2', line: '#44372f', act: '#fff4ee', onAct: DARK, cord: ORANGE };
export const useTheme = () => (useColorScheme() === 'dark' ? dark : light);
/** Four sizes, two weights. */
export const font = {
  title: { fontFamily: 'Gabarito_800ExtraBold', fontSize: 44, lineHeight: 44, letterSpacing: -1.2 },
  head: { fontFamily: 'Gabarito_800ExtraBold', fontSize: 24, lineHeight: 28, letterSpacing: -0.4 },
  body: { fontFamily: 'Gabarito_600SemiBold', fontSize: 17, lineHeight: 23 },
  small: { fontFamily: 'Gabarito_600SemiBold', fontSize: 14, lineHeight: 19 },
};
export const size = (n = 0) => { const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0; while (n >= 1000 && i < 4) { n /= 1000; i++; } return `${i && n < 10 ? n.toFixed(1) : Math.round(n)} ${u[i]}`; };
export const day = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
