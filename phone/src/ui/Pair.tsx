import { useRef, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { pair } from '../engine';
import { messageOf, useStore } from '../store';
import { font, useTheme } from '../theme';
import { Button, T } from './kit';

export function Pair() {
  const c = useTheme();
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
    <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 24, justifyContent: mode === 'paste' ? 'flex-start' : 'space-between', gap: 32 }} keyboardShouldPersistTaps="handled">
      <View style={{ gap: 16, paddingTop: 32 }}>
        <T kind="title">{mode === 'scan' ? 'Point at the code on your PC' : 'Your PC, on this phone. And the other way round.'}</T>
        {mode === 'start' && <T soft>Start PC Link on your computer. It shows a code in the browser. Scan it once, and the two stay linked. No account.</T>}
        {mode === 'scan' && <View style={{ aspectRatio: 1, borderRadius: 24, overflow: 'hidden', backgroundColor: '#000' }}><CameraView style={{ flex: 1 }} barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={busy ? undefined : ({ data }) => data.startsWith('pclink:') && go(data)} /></View>}
        {mode === 'paste' && <TextInput autoFocus multiline autoCapitalize="none" autoCorrect={false} accessibilityLabel="Pairing code" placeholder="pclink://pair?..." placeholderTextColor={c.soft} value={text} onChangeText={setText} style={[font.body, { color: c.ink, backgroundColor: c.card, borderColor: c.line, borderWidth: 1, borderRadius: 12, padding: 16, minHeight: 96, maxHeight: 144, textAlignVertical: 'top' }]} />}
        {(error || why) && !busy ? <T accessibilityRole="alert" style={{ borderLeftWidth: 3, borderColor: c.cord, paddingLeft: 12 }}>{error || why}</T> : null}
        {busy && <T soft>Linking with your PC</T>}
      </View>
      <View style={{ gap: 12 }}>
        {mode === 'start' && <><Button main wide label="Scan the code" onPress={scan} /><Button wide label="Paste a code" onPress={() => { setError(''); setMode('paste'); }} /></>}
        {mode === 'paste' && <Button main wide label="Link" off={busy || !text.trim()} onPress={() => go(text)} />}
        {mode !== 'start' && <Button wide label="Back" onPress={() => { setError(''); setMode('start'); }} />}
      </View>
    </ScrollView>
  );
}
