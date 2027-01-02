import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type TextProps } from 'react-native';
import Svg, { Path, Text as Word } from 'react-native-svg';
import { useStore } from '../store';
import { c, font, typeOf } from '../theme';

export function T({ kind = 'body', soft, style, ...p }: TextProps & { kind?: keyof typeof font; soft?: boolean }) {
  return <Text {...p} style={[font[kind], { color: soft ? c.soft : c.ink }, style]} />;
}
const ICONS = {
  files: 'M3.5 7.5a2 2 0 0 1 2-2h3.6a2 2 0 0 1 1.5.7l1 1.1h6.9a2 2 0 0 1 2 2v7.2a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z',
  photos: 'M7 5h10a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3zM4.500 16.500l4-4 3.400 3.300 2.600-2.300 4.800 4M15.300 8.100a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400z',
  share: 'M4.500 12.500v5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-5M12 15V4.300M8 8l4-3.700L16 8',
  screen: 'M5.700 5h12.600a2.200 2.200 0 0 1 2.200 2.200v7.100a2.200 2.200 0 0 1-2.200 2.200H5.700a2.200 2.200 0 0 1-2.200-2.200V7.200A2.200 2.200 0 0 1 5.700 5zM9 20h6',
  send: 'M19.500 4.500L10.800 13.200M19.500 4.500l-5.300 15-3.400-6.300-6.300-3.400z',
  down: 'M12 5v13.500M6.500 13l5.500 5.500 5.500-5.500', up: 'M12 19V5.500M6.500 11L12 5.500l5.500 5.500',
  back: 'M14.500 6l-6 6 6 6', next: 'M10 7l5 5-5 5', close: 'M7 7l10 10M17 7L7 17', check: 'M6 12.500l4 4L18 8', add: 'M12 5.500v13M5.500 12h13',
  retry: 'M19 12a7 7 0 1 1-2.100-5M19 4v4h-4', save: 'M12 4.500v10.500M8 11.200l4 3.800 4-3.800M5 19.500h14', search: 'M11 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM15.500 15.500L20 20',
  clip: 'M8.500 5.500a2.500 2.500 0 0 0-2.500 2.500v9.500a2.500 2.500 0 0 0 2.500 2.500h7a2.500 2.500 0 0 0 2.500-2.500V8a2.500 2.500 0 0 0-2.500-2.500M10.500 3.500h3a1 1 0 0 1 1 1v1.500a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1V4.500a1 1 0 0 1 1-1zM9.500 11.500h5M9.500 15h3',
  stay: 'M10 14l4-4M8.500 11.500l-2 2a3 3 0 0 0 4.200 4.200l2-2M15.500 12.500l2-2a3 3 0 0 0-4.200-4.200l-2 2',
  scan: 'M4.500 9V6.500a2 2 0 0 1 2-2H9M15 4.500h2.500a2 2 0 0 1 2 2V9M19.500 15v2.500a2 2 0 0 1-2 2H15M9 19.500H6.500a2 2 0 0 1-2-2V15M8 12h8', play: 'M9 6.500l9 5.500-9 5.500z',
};
export type IconName = keyof typeof ICONS;
export function Icon({ name, color = c.ink, size = 24, fill = 'none' }: { name: IconName; color?: string; size?: number; fill?: string }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={ICONS[name]} fill={fill} stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" /></Svg>;
}
/** A sheet of paper with the file type on it. */
export function Paper({ name, width = 32 }: { name: string; width?: number }) {
  const { word, color } = typeOf(name);
  return (
    <Svg width={width} height={width * 1.18} viewBox="0 0 34 40" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d="M5 2h16l9 9v24a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3z" fill={color} fillOpacity={0.16} /><Path d="M21 2l9 9h-6a3 3 0 0 1-3-3z" fill={color} fillOpacity={0.55} />
      <Word x={16} y={29} textAnchor="middle" fontSize={word.length > 3 ? 8 : 9} fontFamily="Geist_500Medium" fill={color}>{word}</Word>
    </Svg>);
}
/** The name of a screen, and below it how the link is. */
export function Head({ title, back, children }: { title: string; back?: () => void; children?: ReactNode }) {
  const st = useStore();
  const run = st.link === 'linked' ? st.transfers.find((t) => t.state === 'running') : undefined;
  const words = run ? `${run.way === 'in' ? 'Saving' : 'Sending'} ${run.name}, ${run.size ? Math.round((run.got / run.size) * 100) : 0}%`
    : { linked: `Linked to ${st.pcName}`, offline: `${st.pcName} is off or away`, failed: 'No direct link', looking: 'Looking for your PC', starting: '', unpaired: '' }[st.link];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: back ? 8 : 24, paddingRight: 12, paddingTop: 20, paddingBottom: 16 }}>
      {back && <Round icon="back" label="Up one folder" onPress={back} back="transparent" />}
      <View style={{ flex: 1 }}>
        <T kind="title" accessibilityRole="header" numberOfLines={1}>{title}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: st.link === 'linked' ? c.green : st.link === 'failed' ? c.red : c.soft }} /><T kind="small" soft accessibilityLiveRegion={run ? 'none' : 'polite'} numberOfLines={1} style={{ flex: 1 }}>{words}</T></View>
      </View>{children}
    </View>);
}
export function Button({ label, onPress, main, off, wide, icon }: { label: string; onPress: () => void; main?: boolean; off?: boolean; wide?: boolean; icon?: IconName }) {
  const front = main ? c.onBlue : c.ink;
  return (
    <Pressable accessibilityRole="button" disabled={off} onPress={onPress} style={({ pressed }) => [s.button, { backgroundColor: main ? c.blue : pressed ? c.line : c.press, opacity: off ? 0.4 : pressed && main ? 0.85 : 1, alignSelf: wide ? 'stretch' : 'center' }]}>
      {icon && <Icon name={icon} color={front} size={21} />}<T style={{ color: front }}>{label}</T>
    </Pressable>);
}
/** A round button with only an icon. The label is for screen readers. */
export function Round({ icon, label, onPress, off, back = c.press, front = c.ink }: { icon: IconName; label: string; onPress: () => void; off?: boolean; back?: string; front?: string }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={off} onPress={onPress} hitSlop={2} style={({ pressed }) => [s.round, { backgroundColor: pressed ? c.line : back, opacity: off ? 0.35 : 1 }]}><Icon name={icon} color={front} size={22} /></Pressable>;
}
/** Rows that belong together. */
export function Group({ name, children }: { name?: string; children: ReactNode }) {
  return <View>{name ? <T kind="small" soft style={{ paddingHorizontal: 8, paddingTop: 8, paddingBottom: 8 }}>{name}</T> : null}<View style={s.group}>{children}</View></View>;
}
export function Row({ icon, title, more, children, onPress, color = c.ink }: { icon: IconName; title: string; more?: string; children?: ReactNode; onPress?: () => void; color?: string }) {
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} accessible={onPress ? true : false} disabled={!onPress} onPress={onPress} style={({ pressed }) => [s.row, pressed && { backgroundColor: c.press }]}>
      <Icon name={icon} color={color} /><View style={{ flex: 1 }}><T numberOfLines={2} style={{ color }}>{title}</T>{more ? <T kind="small" soft numberOfLines={2}>{more}</T> : null}</View>{children}
    </Pressable>);
}
export function Toggle({ icon, label, more, on, set }: { icon: IconName; label: string; more?: string; on: boolean; set: (on: boolean) => void }) {
  return <Row icon={icon} title={label} more={more}>
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: on }} hitSlop={12} onPress={() => set(!on)} style={{ width: 48, height: 28, borderRadius: 14, padding: 3, backgroundColor: on ? c.blue : c.line, alignItems: on ? 'flex-end' : 'flex-start' }}><View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: on ? c.onBlue : '#c9ced3' }} /></Pressable>
  </Row>;
}
export function Note({ title, icon, children, action }: { title: string; icon?: IconName; children?: ReactNode; action?: ReactNode }) {
  return <View style={s.note}>{icon && <View style={{ marginBottom: 12 }}><Icon name={icon} color={c.blue} size={44} /></View>}<T kind="head" style={{ textAlign: 'center' }}>{title}</T>{children ? <T soft style={{ textAlign: 'center' }}>{children}</T> : null}{action ? <View style={{ marginTop: 16 }}>{action}</View> : null}</View>;
}
export const s = StyleSheet.create({
  button: { minHeight: 52, borderRadius: 26, paddingHorizontal: 24, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 10 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  group: { backgroundColor: c.card, borderRadius: 22, overflow: 'hidden', paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 60, paddingHorizontal: 18, paddingVertical: 8 },
  note: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, paddingBottom: 96, gap: 6 },
  page: { flex: 1 },
});
