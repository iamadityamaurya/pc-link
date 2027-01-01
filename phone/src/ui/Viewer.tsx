import { useCallback, useEffect, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fileUrl, look, saveToPhone } from '../engine';
import { say } from '../store';
import { DARK, size, SKY } from '../theme';
import type { Item } from '../types';
import { Button, Round, T } from './kit';

function Player({ item, bad }: { item: Item; bad: () => void }) {
  const player = useVideoPlayer(fileUrl(item.path), (p) => { p.bufferOptions = { preferredForwardBufferDuration: 15, maxBufferBytes: 24 * 1024 * 1024 }; p.play(); });
  useEffect(() => { const l = player.addListener('statusChange', ({ status }) => status === 'error' && bad()); return () => l.remove(); }, [player, bad]);
  return <VideoView player={player} style={{ flex: 1 }} contentFit="contain" fullscreenOptions={{ enable: true }} />;
}
export function Viewer({ items, start, close }: { items: Item[]; start: number; close: () => void }) {
  const [at, setAt] = useState(start);
  const [bad, setBad] = useState(false);
  const pad = useSafeAreaInsets();
  const i = items[at];
  useEffect(() => { const b = BackHandler.addEventListener('hardwareBackPress', () => { close(); return true; }); return () => b.remove(); }, [close]);
  const plain = i.kind === 'file' || !i.kind;
  const openIt = useCallback((f: Item) => { if (!look(f)) setBad(true); }, []);
  useEffect(() => { const f = items[start]; if (f.kind === 'file' || !f.kind) openIt(f); }, [items, start, openIt]); // tapped in the list, so it opens at once
  const go = (n: number) => { setBad(false); setAt(n); };
  const light = { color: '#fff4ee' };
  const big = i.kind === 'image' && (i.size ?? 0) > 60e6;
  const step = (n: number, label: string) => <Round icon={label === 'Next' ? 'next' : 'back'} label={label} off={!items[n]} onPress={() => go(n)} back="#352a24" front="#fff4ee" />;
  return (
    <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#17110e', paddingTop: pad.top, paddingBottom: pad.bottom }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
        <Round icon="close" label="Close" onPress={close} back="#352a24" front="#fff4ee" />
        <View style={{ flex: 1 }}><T numberOfLines={1} style={light}>{i.name}</T><T kind="small" style={{ color: '#b8aaa2' }}>{size(i.size)}</T></View>
      </View>
      <View style={{ flex: 1 }} key={i.path}>
        {plain && !bad ? <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 24 }}><View style={{ width: 120, height: 140, borderRadius: 32, backgroundColor: SKY, alignItems: 'center', justifyContent: 'center' }}><T kind="head" style={{ color: DARK }}>{(i.name.includes('.') ? i.name.split('.').pop()! : 'file').slice(0, 4).toUpperCase()}</T></View><View><Button tone="white" label="Open" onPress={() => openIt(i)} /></View></View>
          : bad || big ? <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 }}><T style={[light, { textAlign: 'center' }]}>{plain ? 'No app on this phone opens this file. You can still save it.' : 'This phone cannot show this file. Save it instead.'}</T></View>
          : i.kind === 'image' ? <Image source={fileUrl(i.path)} cachePolicy="none" contentFit="contain" style={{ flex: 1 }} onError={() => setBad(true)} />
          : <Player item={i} bad={() => setBad(true)} />}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 12 }}>
        {step(at - 1, 'Previous')}
        <Button tone="white" icon="save" label="Save" onPress={() => { saveToPhone(i); say('Saving to this phone'); }} />
        {step(at + 1, 'Next')}
      </View>
    </View>
  );
}
