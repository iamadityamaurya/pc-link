import { useColorScheme } from 'react-native';
const light = { bg: '#f3f5f4', card: '#ffffff', ink: '#10201c', soft: '#5a6964', line: '#d9dfdc', act: '#10201c', onAct: '#ffffff', cord: '#ff5a1f' };
const dark: typeof light = { bg: '#0d1412', card: '#18231f', ink: '#e9f0ed', soft: '#94a39d', line: '#283631', act: '#e9f0ed', onAct: '#10201c', cord: '#ff5a1f' };
export const useTheme = () => (useColorScheme() === 'dark' ? dark : light);
/** Four sizes, two weights. */
export const font = {
  title: { fontFamily: 'SchibstedGrotesk_700Bold', fontSize: 32, lineHeight: 36, letterSpacing: -0.8 },
  head: { fontFamily: 'SchibstedGrotesk_700Bold', fontSize: 19, lineHeight: 24, letterSpacing: -0.2 },
  body: { fontFamily: 'SchibstedGrotesk_500Medium', fontSize: 16, lineHeight: 22 },
  small: { fontFamily: 'SchibstedGrotesk_500Medium', fontSize: 13, lineHeight: 18 },
};
export const size = (n = 0) => { const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0; while (n >= 1000 && i < 4) { n /= 1000; i++; } return `${i && n < 10 ? n.toFixed(1) : Math.round(n)} ${u[i]}`; };
export const day = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
