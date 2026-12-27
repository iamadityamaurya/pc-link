import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { SchibstedGrotesk_500Medium } from '@expo-google-fonts/schibsted-grotesk/500Medium';
import { SchibstedGrotesk_700Bold } from '@expo-google-fonts/schibsted-grotesk/700Bold';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { connect, start } from './src/engine';
import { useStore } from './src/store';
import { useTheme } from './src/theme';
import type { Item } from './src/types';
import { Cord } from './src/ui/Cord';
import { Files, Photos } from './src/ui/Files';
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
  const base = { flex: 1, backgroundColor: c.bg, paddingTop: pad.top, paddingBottom: pad.bottom };
  if (st.link === 'starting') return <View style={base} />;
  if (st.link === 'unpaired') return <View style={base}><Pair /></View>;
  const linked = st.link === 'linked';
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={base}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 }}>
          <T>Phone</T><Cord /><T numberOfLines={1} style={{ maxWidth: 120 }}>{st.pcName}</T>
        </View>
        <View style={{ flex: 1 }}>
          {!linked && tab !== 'send'
            ? st.link === 'offline' ? <Note title={`${st.pcName} is not reachable`}>Turn it on and start PC Link. This page connects by itself.</Note>
              : st.link === 'failed' ? <Note title="No direct link on this network" action={<Button main label="Try again" onPress={connect} />}>Files never go through a server, so the two need a direct way. Joining the same Wi-Fi as the PC usually works.</Note>
              : <Note title="Looking for your PC">This takes a few seconds.</Note>
            : tab === 'files' ? <Files open={open} /> : tab === 'photos' ? <Photos open={open} /> : tab === 'send' ? <Share /> : <Screen />}
        </View>
        {st.said ? <View pointerEvents="none" style={{ position: 'absolute', left: 20, right: 20, bottom: pad.bottom + 84, alignItems: 'center' }}><View style={{ backgroundColor: c.act, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 12 }}><T accessibilityLiveRegion="polite" style={{ color: c.onAct }}>{st.said}</T></View></View> : null}
        <View accessibilityRole="tablist" style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: c.line, paddingTop: 6 }}>
          {TABS.map(([id, label]) => { const on = tab === id; return (
            <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setTab(id)} style={{ flex: 1, alignItems: 'center', paddingVertical: 6, gap: 2 }}>
              <Icon name={id} color={on ? c.cord : c.soft} /><T kind="small" soft={!on}>{label}</T>
            </Pressable>); })}
        </View>
      </View>
      {shown && <Viewer items={shown.items} start={shown.at} close={close} />}
      <StatusBar style={shown ? 'light' : 'auto'} />
    </View>
  );
}
export default function App() {
  const [ready] = useFonts({ SchibstedGrotesk_500Medium, SchibstedGrotesk_700Bold });
  return ready ? <SafeAreaProvider><Main /></SafeAreaProvider> : null;
}
