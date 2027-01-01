import { useRef, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { pair } from '../engine';
import { messageOf, useStore } from '../store';
import { c, font } from '../theme';
import { Button, T } from './kit';

/** A laptop and a phone, linked. */
const Art = () => {
  const line = { fill: 'none', stroke: c.blue, strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width="100%" height={190} viewBox="0 0 320 190" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Rect x={28} y={28} width={164} height={108} rx={12} {...line} fill={c.card} /><Path d="M12 152h196" {...line} />
      <Rect x={236} y={52} width={60} height={112} rx={14} {...line} fill={c.card} /><Path d="M260 152h12" {...line} />
      <Path d="M110 82C160 82 196 108 266 108" {...line} stroke={c.softTint} strokeDasharray={[1, 9]} /><Circle cx={110} cy={82} r={6} fill={c.blue} /><Circle cx={266} cy={108} r={6} fill={c.blue} />
    </Svg>);
};
export function Pair() {
  const { why } = useStore();
  const [mode, setMode] = useState<'start' | 'scan' | 'paste'>('start');
  const [allowed, ask] = useCameraPermissions();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const go = async (code: string) => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try { await pair(code); } catch (e) { setError(messageOf(e)); setMode((m) => (m === 'scan' ? 'start' : m)); }
    lock.current = false; setBusy(false);
  };
  const scan = async () => { setError(''); if (allowed?.granted || (await ask()).granted) setMode('scan'); else setError('Allow the camera in the Android settings, or paste the code.'); };
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ flexGrow: 1, padding: 24, justifyContent: mode === 'paste' ? 'flex-start' : 'space-between', gap: 32 }} keyboardShouldPersistTaps="handled">
      <View style={{ gap: 16, paddingTop: 32 }}>
        <T kind="title" accessibilityRole="header">{mode === 'scan' ? 'Scan the code on your PC' : mode === 'paste' ? 'Paste the code' : 'Link your PC'}</T>
        {mode === 'start' && <T soft>Start PC Link on the PC, then scan its code.</T>}
        {mode === 'scan' && <View style={{ aspectRatio: 1, borderRadius: 28, overflow: 'hidden', backgroundColor: c.card }}><CameraView style={{ flex: 1 }} barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={busy ? undefined : ({ data }) => data.startsWith('pclink:') && go(data)} /></View>}
        {mode === 'paste' && <TextInput autoFocus multiline autoCapitalize="none" autoCorrect={false} accessibilityLabel="Pairing code" placeholder="pclink://pair?..." placeholderTextColor={c.soft} selectionColor={c.blue} value={text} onChangeText={setText} style={[font.body, { color: c.ink, backgroundColor: c.card, borderRadius: 22, padding: 20, minHeight: 96, maxHeight: 144, textAlignVertical: 'top' }]} />}
        {(error || why) && !busy ? <T accessibilityRole="alert" style={{ color: c.red, backgroundColor: c.card, borderRadius: 22, overflow: 'hidden', paddingHorizontal: 18, paddingVertical: 14 }}>{error || why}</T> : null}
        {busy && <T soft>Linking</T>}
      </View>
      <View style={{ gap: 12 }}>
        {mode === 'start' && <><Art /><Button main wide icon="scan" label="Scan the code" onPress={scan} /><Button wide label="Paste a code" onPress={() => { setError(''); setMode('paste'); }} /></>}
        {mode === 'paste' && <Button main wide label="Link" off={busy || !text.trim()} onPress={() => go(text)} />}
        {mode !== 'start' && <Button wide label="Back" onPress={() => { setError(''); setMode('start'); }} />}
      </View>
    </ScrollView>
  );
}
