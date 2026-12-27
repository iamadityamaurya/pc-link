import { useEffect, useState } from 'react';
import { BackHandler, Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fileUrl, saveToPhone } from '../engine';
import { say } from '../store';
import { size } from '../theme';
import type { Item } from '../types';
import { Icon, T } from './kit';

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
  const go = (n: number) => { setBad(false); setAt(n); };
  const light = { color: '#e9f0ed' };
  const big = i.kind === 'image' && (i.size ?? 0) > 60e6;
  const step = (n: number, label: string) => <Pressable accessibilityRole="button" disabled={!items[n]} onPress={() => go(n)} style={{ minHeight: 48, minWidth: 88, justifyContent: 'center', alignItems: 'center', opacity: items[n] ? 1 : 0.3 }}><T style={light}>{label}</T></Pressable>;
  return (
    <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#0a100e', paddingTop: pad.top, paddingBottom: pad.bottom }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={8} onPress={close} style={{ padding: 8 }}><Icon name="close" color="#e9f0ed" /></Pressable>
        <View style={{ flex: 1 }}><T numberOfLines={1} style={light}>{i.name}</T><T kind="small" style={{ color: '#94a39d' }}>{size(i.size)}, stays on the PC</T></View>
      </View>
      <View style={{ flex: 1 }} key={i.path}>
        {bad || big || i.kind === 'file' || !i.kind ? <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 }}><T style={[light, { textAlign: 'center' }]}>{i.kind === 'file' ? 'Save it to open it with another app.' : 'This phone cannot show this file here. Save it to open it with another app.'}</T></View>
          : i.kind === 'image' ? <Image source={fileUrl(i.path)} cachePolicy="none" contentFit="contain" style={{ flex: 1 }} onError={() => setBad(true)} />
          : <Player item={i} bad={() => setBad(true)} />}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 12 }}>
        {step(at - 1, 'Previous')}
        <Pressable accessibilityRole="button" onPress={() => { saveToPhone(i); say('Saving to this phone'); }} style={{ backgroundColor: '#e9f0ed', borderRadius: 12, minHeight: 48, paddingHorizontal: 20, justifyContent: 'center' }}><T style={{ color: '#10201c' }}>Save to phone</T></Pressable>
        {step(at + 1, 'Next')}
      </View>
    </View>
  );
}
