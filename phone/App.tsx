import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Geist_400Regular } from '@expo-google-fonts/geist/400Regular';
import { Geist_500Medium } from '@expo-google-fonts/geist/500Medium';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { connect, offerAuto, start } from './src/engine';
import { useStore } from './src/store';
import { c } from './src/theme';
import type { Item } from './src/types';
import { Files, Photos } from './src/ui/Files';
import { How } from './src/ui/How';
import { Button, Head, Icon, Note, T } from './src/ui/kit';
import { Pair } from './src/ui/Pair';
import { Screen } from './src/ui/Screen';
import { Share } from './src/ui/Share';
import { Viewer } from './src/ui/Viewer';

const TABS = [['files', 'Files'], ['photos', 'Photos'], ['share', 'Share'], ['screen', 'Screen']] as const;
type Tab = (typeof TABS)[number][0];

function Main() {
  const pad = useSafeAreaInsets();
  const st = useStore();
  const [tab, setTab] = useState<Tab>('files');
  const [shown, setShown] = useState<{ items: Item[]; at: number } | null>(null);
  const open = useCallback((items: Item[], at: number) => setShown({ items, at }), []);
  const close = useCallback(() => setShown(null), []);
  useEffect(() => { void start(); }, []);
  useEffect(() => { if (st.link !== 'linked') return; const t = setTimeout(offerAuto, 1200); return () => clearTimeout(t); }, [st.link]);
  const base = { flex: 1, backgroundColor: c.bg, paddingTop: pad.top };
  if (st.link === 'starting') return <View style={base} />;
  if (st.link === 'unpaired') return <View style={[base, { paddingBottom: pad.bottom }]}><Pair /><StatusBar style="light" /></View>;
  const linked = st.link === 'linked';
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={base}>
        <View style={{ flex: 1 }}>
          {!linked && tab !== 'share'
            ? <><Head title={TABS.find(([id]) => id === tab)![1]} />{st.link === 'offline' ? <Note icon="screen" title={`${st.pcName} is offline`}>Start PC Link on it.</Note>
              : st.link === 'failed' ? <Note icon="stay" title="This network blocks direct links" action={<Button main icon="retry" label="Try again" onPress={connect} />}>Join the same Wi-Fi as the PC.</Note>
              : <Note icon="stay" title="Looking for your PC" />}</>
            : tab === 'files' ? <Files open={open} covered={Boolean(shown)} /> : tab === 'photos' ? <Photos open={open} /> : tab === 'share' ? <Share /> : <Screen />}
        </View>
        {st.said ? <View pointerEvents="none" style={{ position: 'absolute', left: 20, right: 20, bottom: pad.bottom + 84, alignItems: 'center' }}><View style={{ backgroundColor: c.onTint, borderRadius: 24, paddingHorizontal: 22, paddingVertical: 12 }}><T accessibilityLiveRegion="polite" style={{ color: c.onBlue }}>{st.said}</T></View></View> : null}
        <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: c.bar, paddingTop: 10, paddingBottom: pad.bottom + 10, paddingHorizontal: 8 }}>
          {TABS.map(([id, label]) => { const on = tab === id; return (
            <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setTab(id)} style={{ flex: 1, alignItems: 'center', gap: 3 }}>
<Icon name={id} color={on ? c.blue : c.soft} /><T kind="small" style={{ color: on ? c.blue : c.soft }}>{label}</T>
            </Pressable>); })}
        </View>
      </View>
      {shown && <Viewer items={shown.items} start={shown.at} close={close} />}
      <How />
      <StatusBar style="light" />
    </View>
  );
}
export default function App() {
  const [ready] = useFonts({ Geist_400Regular, Geist_500Medium });
  return ready ? <SafeAreaProvider><Main /></SafeAreaProvider> : null;
}
