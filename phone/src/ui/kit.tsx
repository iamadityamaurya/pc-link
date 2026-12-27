import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, Text, View, type TextProps } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { DARK, font, ORANGE, SKY, useTheme } from '../theme';

export function T({ kind = 'body', soft, style, ...p }: TextProps & { kind?: keyof typeof font; soft?: boolean }) {
  const c = useTheme();
  return <Text {...p} style={[font[kind], { color: soft ? c.soft : c.ink }, style]} />;
}
const ICONS = {
  files: 'M3 7v12h18V8h-9l-2-3H3z', photos: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9v.1', send: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', screen: 'M4 5h16v11H4zM2 20h20',
  back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', close: 'M6 6l12 12M18 6L6 18', check: 'M5 12.5l5 5L19 7', add: 'M12 5v14M5 12h14', retry: 'M20 12a8 8 0 1 1-2.5-5.8M20 3v5h-5', save: 'M12 4v11M6.5 10l5.5 5.5L17.5 10M5 20h14', clip: 'M8 5H5v16h14V5h-3M9 3h6v4H9z', stay: 'M9 15l6-6M10 6l2-2a4 4 0 0 1 6 6l-2 2M14 18l-2 2a4 4 0 0 1-6-6l2-2', scan: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M8 12h8',
};
export type IconName = keyof typeof ICONS;
export function Icon({ name, color, size = 24, fill = 'none' }: { name: IconName; color: string; size?: number; fill?: string }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={ICONS[name]} fill={fill} stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" /></Svg>;
}
type Tone = 'main' | 'plain' | 'white' | 'dark';
export function Button({ label, onPress, tone = 'plain', off, wide, icon }: { label: string; onPress: () => void; tone?: Tone; off?: boolean; wide?: boolean; icon?: IconName }) {
  const c = useTheme();
  const [back, front] = { main: [c.act, c.onAct], plain: [c.card, c.ink], white: ['#ffffff', DARK], dark: [DARK, '#ffffff'] }[tone];
  return (
    <Pressable accessibilityRole="button" disabled={off} onPress={onPress} style={({ pressed }) => [s.button, { backgroundColor: back, opacity: off ? 0.35 : 1, transform: [{ scale: pressed ? 0.97 : 1 }], alignSelf: wide ? 'stretch' : 'flex-start' }]}>
      {icon && <Icon name={icon} color={front} size={22} />}<T style={{ color: front, fontSize: 18 }}>{label}</T>
    </Pressable>
  );
}
/** A round button with only an icon. The label is for screen readers. */
export function Round({ icon, label, onPress, off, back, front }: { icon: IconName; label: string; onPress: () => void; off?: boolean; back?: string; front?: string }) {
  const c = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={off} onPress={onPress} hitSlop={4} style={({ pressed }) => [s.round, { backgroundColor: back ?? c.card, opacity: off ? 0.35 : pressed ? 0.7 : 1 }]}><Icon name={icon} color={front ?? c.ink} size={22} /></Pressable>;
}
/** The coloured square in front of a row. */
export function Tile({ icon, tone, children }: { icon?: IconName; tone?: 'sky' | 'orange'; children?: ReactNode }) {
  const c = useTheme();
  return <View style={[s.tile, { backgroundColor: tone === 'sky' ? SKY : tone === 'orange' ? ORANGE : c.line }]}>{icon ? <Icon name={icon} color={tone ? DARK : c.ink} fill={icon === 'files' ? '#ffffff' : 'none'} /> : children}</View>;
}
export function Toggle({ icon, label, on, set }: { icon: IconName; label: string; on: boolean; set: (on: boolean) => void }) {
  const c = useTheme();
  return <View style={s.line}><Tile icon={icon} tone={on ? 'sky' : undefined} /><T style={{ flex: 1 }}>{label}</T><Switch accessibilityLabel={label} value={on} onValueChange={set} trackColor={{ true: ORANGE, false: c.line }} thumbColor="#ffffff" /></View>;
}
export function Card({ children }: { children: ReactNode }) { const c = useTheme(); return <View style={{ backgroundColor: c.card, borderRadius: 28, padding: 16, gap: 14 }}>{children}</View>; }
export function Note({ title, icon, children, action }: { title: string; icon?: IconName; children?: ReactNode; action?: ReactNode }) {
  return <View style={s.note}>{icon && <View style={[s.big, { backgroundColor: SKY }]}><Icon name={icon} color={DARK} size={40} fill={icon === 'files' ? '#ffffff' : 'none'} /></View>}<T kind="head" style={{ textAlign: 'center' }}>{title}</T>{children ? <T soft style={{ textAlign: 'center' }}>{children}</T> : null}{action ? <View style={{ marginTop: 12 }}>{action}</View> : null}</View>;
}
export const s = StyleSheet.create({
  button: { minHeight: 56, borderRadius: 28, paddingHorizontal: 26, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 10 },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  tile: { width: 52, height: 52, borderRadius: 17, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52 },
  big: { width: 88, height: 88, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  note: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 6 },
  page: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 68, marginHorizontal: 12, paddingHorizontal: 8, borderRadius: 20 },
});
