import { useRef, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { pair } from '../engine';
import { messageOf, useStore } from '../store';
import { DARK, font, ORANGE, SKY } from '../theme';
import { Button, T } from './kit';

/** A laptop and a phone on one cord. */
const Art = () => (
  <Svg width="100%" height={210} viewBox="0 0 340 210" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Path d="M196 152 C 226 152, 214 200, 244 200 S 281 206, 281 186" fill="none" stroke="#fff" strokeWidth={8} strokeLinecap="round" />
    <Rect x={18} y={14} width={196} height={130} rx={14} fill={DARK} /><Rect x={27} y={23} width={178} height={112} rx={7} fill={SKY} />
    <Circle cx={150} cy={62} r={20} fill="#fffbe8" /><Path d="M27 104l44-42 40 32 34-22 60 36v20a7 7 0 0 1-7 7H34a7 7 0 0 1-7-7z" fill="#2f7be6" />
    <Path d="M2 146h228l-9 13H11z" fill="#efe9e4" />
    <Rect x={242} y={38} width={78} height={150} rx={19} fill={DARK} /><Rect x={249} y={45} width={64} height={136} rx={13} fill={SKY} /><Path d="M249 128q30-20 64 2v38a13 13 0 0 1-13 13h-38a13 13 0 0 1-13-13z" fill="#2f7be6" /><Path d="M264 122h36c-3 10-8 13-14 13h-10c-6 0-10-5-12-13zM283 84c16 10 18 24 16 34h-16zM279 90c-10 9-13 18-13 28h13z" fill="#fff" />
  </Svg>
);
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
    <ScrollView style={{ backgroundColor: ORANGE }} contentContainerStyle={{ flexGrow: 1, padding: 24, justifyContent: mode === 'paste' ? 'flex-start' : 'space-between', gap: 32 }} keyboardShouldPersistTaps="handled">
      <View style={{ gap: 16, paddingTop: 32 }}>
        <T kind="title" style={{ color: DARK, fontSize: 60, lineHeight: 58, letterSpacing: -2 }}>{mode === 'scan' ? 'Scan the code on your PC' : mode === 'paste' ? 'Paste the code' : 'Link your PC'}</T>
        {mode === 'start' && <T style={{ color: DARK, fontSize: 20, lineHeight: 26 }}>Start PC Link on the PC, then scan its code.</T>}
        {mode === 'scan' && <View style={{ aspectRatio: 1, borderRadius: 40, overflow: 'hidden', borderWidth: 8, borderColor: DARK, backgroundColor: DARK }}><CameraView style={{ flex: 1 }} barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={busy ? undefined : ({ data }) => data.startsWith('pclink:') && go(data)} /></View>}
        {mode === 'paste' && <TextInput autoFocus multiline autoCapitalize="none" autoCorrect={false} accessibilityLabel="Pairing code" placeholder="pclink://pair?..." placeholderTextColor="#6b605a" value={text} onChangeText={setText} style={[font.body, { color: DARK, backgroundColor: '#fff', borderRadius: 28, padding: 20, minHeight: 96, maxHeight: 144, textAlignVertical: 'top' }]} />}
        {(error || why) && !busy ? <T accessibilityRole="alert" style={{ color: '#fff', backgroundColor: DARK, borderRadius: 20, overflow: 'hidden', paddingHorizontal: 18, paddingVertical: 14 }}>{error || why}</T> : null}
        {busy && <T style={{ color: DARK }}>Linking</T>}
      </View>
      <View style={{ gap: 12 }}>
        {mode === 'start' && <><Art /><Button tone="dark" wide icon="scan" label="Scan the code" onPress={scan} /><Button tone="white" wide label="Paste a code" onPress={() => { setError(''); setMode('paste'); }} /></>}
        {mode === 'paste' && <Button tone="dark" wide label="Link" off={busy || !text.trim()} onPress={() => go(text)} />}
        {mode !== 'start' && <Button tone="white" wide label="Back" onPress={() => { setError(''); setMode('start'); }} />}
      </View>
    </ScrollView>
  );
}
