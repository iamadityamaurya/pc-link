import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type TextProps } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { font, useTheme } from '../theme';

export function T({ kind = 'body', soft, style, ...p }: TextProps & { kind?: keyof typeof font; soft?: boolean }) {
  const c = useTheme();
  return <Text {...p} style={[font[kind], { color: soft ? c.soft : c.ink }, style]} />;
}
export function Button({ label, onPress, main, off, wide }: { label: string; onPress: () => void; main?: boolean; off?: boolean; wide?: boolean }) {
  const c = useTheme();
  return (
    <Pressable accessibilityRole="button" disabled={off} onPress={onPress} style={({ pressed }) => [s.button, { backgroundColor: main ? c.act : c.card, borderColor: main ? c.act : c.line, opacity: off ? 0.4 : pressed ? 0.75 : 1, alignSelf: wide ? 'stretch' : 'flex-start' }]}>
      <T style={{ color: main ? c.onAct : c.ink }}>{label}</T>
    </Pressable>
  );
}
export function Note({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return <View style={s.note}><T kind="head" style={{ textAlign: 'center' }}>{title}</T><T soft style={{ textAlign: 'center', marginBottom: 12 }}>{children}</T>{action ? <View>{action}</View> : null}</View>;
}
const ICONS = {
  files: 'M3 7.5V18a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9.5a2 2 0 0 0-2-2h-7l-2-3H5a2 2 0 0 0-2 2z',
  photos: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9.2v.1',
  send: 'M12 20V5M6 11l6-6 6 6',
  screen: 'M3 5h18v11H3zM9 20h6M12 16v4',
  back: 'M15 5l-7 7 7 7',
  close: 'M6 6l12 12M18 6L6 18',
};
export function Icon({ name, color, size = 24 }: { name: keyof typeof ICONS; color: string; size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={ICONS[name]} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" /></Svg>;
}
export const s = StyleSheet.create({
  button: { minHeight: 48, borderRadius: 12, borderWidth: 1, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
  note: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 8 },
  page: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingHorizontal: 20 },
});
