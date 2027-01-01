import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Gabarito_600SemiBold } from '@expo-google-fonts/gabarito/600SemiBold';
import { Gabarito_800ExtraBold } from '@expo-google-fonts/gabarito/800ExtraBold';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { connect, offerAuto, start } from './src/engine';
import { useStore } from './src/store';
import { DARK, ORANGE, useTheme } from './src/theme';
import type { Item } from './src/types';
import { Cord } from './src/ui/Cord';
import { Files, Photos } from './src/ui/Files';
import { How } from './src/ui/How';
import { Button, Icon, Note, T } from './src/ui/kit';
import { Pair } from './src/ui/Pair';
import { Screen } from './src/ui/Screen';
import { Share } from './src/ui/Share';
import { Viewer } from './src/ui/Viewer';

const TABS = [['files', 'Files'], ['photos', 'Photos'], ['send', 'Share'], ['screen', 'Screen']] as const;
type Tab = (typeof TABS)[number][0];

function Main() {
  const c = useTheme();
  const pad = useSafeAreaInsets();
  const st = useStore();
  const [tab, setTab] = useState<Tab>('files');
  const [shown, setShown] = useState<{ items: Item[]; at: number } | null>(null);
  const open = useCallback((items: Item[], at: number) => setShown({ items, at }), []);
  const close = useCallback(() => setShown(null), []);
  useEffect(() => { void start(); }, []);
  useEffect(() => { if (st.link !== 'linked') return; const t = setTimeout(offerAuto, 1200); return () => clearTimeout(t); }, [st.link]);
  const base = { flex: 1, backgroundColor: c.bg, paddingTop: pad.top, paddingBottom: pad.bottom };
  if (st.link === 'starting') return <View style={base} />;
  if (st.link === 'unpaired') return <View style={[base, { backgroundColor: ORANGE }]}><Pair /><StatusBar style="dark" /></View>;
  const linked = st.link === 'linked';
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={base}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: 12, marginTop: 8, marginBottom: 4, paddingHorizontal: 18, height: 80, borderRadius: 28, backgroundColor: linked ? ORANGE : c.card }}>
          <T style={linked && { color: DARK }}>Phone</T><Cord /><T style={linked && { color: DARK }}>PC</T>
        </View>
        <View style={{ flex: 1 }}>
          {!linked && tab !== 'send'
            ? st.link === 'offline' ? <Note icon="screen" title={`${st.pcName} is offline`}>Start PC Link on it.</Note>
              : st.link === 'failed' ? <Note icon="stay" title="This network blocks direct links" action={<Button tone="main" icon="retry" label="Try again" onPress={connect} />}>Join the same Wi-Fi as the PC.</Note>
              : <Note icon="stay" title="Looking for your PC" />
            : tab === 'files' ? <Files open={open} covered={Boolean(shown)} /> : tab === 'photos' ? <Photos open={open} /> : tab === 'send' ? <Share /> : <Screen />}
        </View>
        {st.said ? <View pointerEvents="none" style={{ position: 'absolute', left: 20, right: 20, bottom: pad.bottom + 84, alignItems: 'center' }}><View style={{ backgroundColor: c.act, borderRadius: 28, paddingHorizontal: 24, paddingVertical: 14 }}><T accessibilityLiveRegion="polite" style={{ color: c.onAct }}>{st.said}</T></View></View> : null}
        <View accessibilityRole="tablist" style={{ flexDirection: 'row', paddingTop: 8, paddingBottom: 6, paddingHorizontal: 8 }}>
          {TABS.map(([id, label]) => { const on = tab === id; return (
            <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setTab(id)} style={{ flex: 1, alignItems: 'center', gap: 3 }}>
              <View key={String(on)} style={{ width: 64, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? ORANGE : 'transparent' }}><Icon name={id} color={on ? DARK : c.soft} /></View><T kind="small" soft={!on}>{label}</T>
            </Pressable>); })}
        </View>
      </View>
      {shown && <Viewer items={shown.items} start={shown.at} close={close} />}
      <How />
      <StatusBar style={shown ? 'light' : 'auto'} />
    </View>
  );
}
export default function App() {
  const [ready] = useFonts({ Gabarito_600SemiBold, Gabarito_800ExtraBold });
  return ready ? <SafeAreaProvider><Main /></SafeAreaProvider> : null;
}
