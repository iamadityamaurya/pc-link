import { useState } from 'react';
import { Alert, Pressable, ScrollView, Switch, TextInput, View } from 'react-native';
import { addFolder, allowPhotos, cancelTransfer, pickAndSend, removeFolder, sendText, setClipboard, unpair } from '../engine';
import { messageOf, say, useStore } from '../store';
import { font, size, useTheme } from '../theme';
import { Button, T } from './kit';

export function Share() {
  const c = useTheme();
  const st = useStore();
  const [text, setText] = useState('');
  const on = st.link === 'linked';
  const row = { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, gap: 12, minHeight: 48 };
  const quiet = (label: string, name: string, press: () => void) => <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${name}`} hitSlop={8} onPress={press} style={{ minHeight: 44, justifyContent: 'center' }}><T kind="small" soft>{label}</T></Pressable>;
  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 36 }} keyboardShouldPersistTaps="handled">
      <View style={{ gap: 12 }}>
        <T kind="title">Send to {st.pcName}</T>
        <Button main wide off={!on} label="Choose files" onPress={() => pickAndSend().catch((e) => say(messageOf(e)))} />
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
          <TextInput multiline accessibilityLabel="Text for the PC" placeholder="Text or link to copy on the PC" placeholderTextColor={c.soft} value={text} onChangeText={setText} style={[font.body, { flex: 1, color: c.ink, backgroundColor: c.card, borderColor: c.line, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 48, maxHeight: 140 }]} />
          <Button off={!on || !text.trim()} label="Copy" onPress={() => sendText(text).then((ok) => ok && setText(''))} />
        </View>
      </View>
      <View style={row}>
        <View style={{ flex: 1 }}><T>Same clipboard on both</T><T kind="small" soft>Copied text goes both ways. Android pauses this app when it is closed, so open it once to catch up.</T></View>
        <Switch accessibilityLabel="Same clipboard on both" value={st.clipboard} onValueChange={setClipboard} trackColor={{ true: c.cord, false: c.line }} thumbColor="#ffffff" />
      </View>
      {st.transfers.length > 0 && <View style={{ gap: 14 }}>
        <T kind="head">Transfers</T>
        {st.transfers.slice(0, 12).map((t) => (
          <View key={t.id} style={{ gap: 6 }}>
            <View style={row}>
              <View style={{ flex: 1 }}><T numberOfLines={1}>{t.name}</T><T kind="small" soft>{t.way === 'in' ? 'To this phone' : 'To the PC'}. {t.state === 'running' ? `${t.size ? Math.round((t.got / t.size) * 100) : 0}% of ${size(t.size)}` : t.state === 'done' ? size(t.size) : t.state === 'waiting' ? 'Waiting' : t.why ?? 'Stopped'}</T></View>
              {t.state === 'stopped' && t.retry ? <Button label="Continue" onPress={t.retry} /> : t.state !== 'done' ? quiet('Cancel', t.name, () => cancelTransfer(t.id)) : null}
            </View>
            {t.state === 'running' && <View style={{ height: 4, borderRadius: 2, backgroundColor: c.line, overflow: 'hidden' }}><View style={{ height: 4, width: `${t.size ? (t.got / t.size) * 100 : 0}%`, backgroundColor: c.cord }} /></View>}
          </View>))}
      </View>}
      <View style={{ gap: 8 }}>
        <T kind="head">What {st.pcName} can open here</T>
        <T soft kind="small">While this app is open. Your PC can look and copy, never change or delete.</T>
        <View style={row}><T>Photos and videos</T>{st.photos ? <T kind="small" soft>Shared</T> : <Button label="Allow" onPress={() => allowPhotos()} />}</View>
        {st.folders.map((f) => <View key={f.uri} style={row}><T numberOfLines={1} style={{ flex: 1 }}>{f.name}</T>{quiet('Stop sharing', f.name, () => removeFolder(f.uri))}</View>)}
        <Button label="Share a folder" onPress={() => addFolder().catch((e) => say(messageOf(e)))} />
      </View>
      <View style={{ gap: 12, paddingBottom: 16 }}>
        <Button label={`Unlink ${st.pcName}`} onPress={() => Alert.alert(`Unlink ${st.pcName}?`, 'You need a new code to link again.', [{ text: 'Keep' }, { text: 'Unlink', style: 'destructive', onPress: () => void unpair() }])} />
      </View>
    </ScrollView>
  );
}
