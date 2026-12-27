import { useState } from 'react';
import { Alert, Pressable, ScrollView, TextInput, View } from 'react-native';
import { addFolder, allowPhotos, cancelTransfer, pickAndSend, removeFolder, sendText, setAuto, setClipboard, setStay, showHow, unpair } from '../engine';
import { messageOf, say, useStore } from '../store';
import { DARK, font, ORANGE, size, SKY, useTheme } from '../theme';
import { Button, Card, Icon, Round, s, T, Tile, Toggle } from './kit';

const askAuto = (on: boolean) => on ? showHow(true) : Alert.alert('Stop sending copies?', 'In the next screen, tap Installed apps, then PC Link copies, and turn it off.',
  [{ text: 'Cancel' }, { text: 'Open settings', onPress: setAuto }]);
export function Share() {
  const c = useTheme();
  const st = useStore();
  const [text, setText] = useState('');
  const on = st.link === 'linked';
  const give = () => sendText(text).then((ok) => ok && setText(''));
  return (
    <ScrollView contentContainerStyle={{ padding: 12, gap: 12 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <Pressable accessibilityRole="button" disabled={!on} onPress={() => pickAndSend().catch((e) => say(messageOf(e)))} style={({ pressed }) => ({ backgroundColor: on ? SKY : c.card, borderRadius: 28, padding: 20, height: 172, justifyContent: 'space-between', transform: [{ scale: pressed ? 0.98 : 1 }] })}>
        <View style={{ width: 60, height: 60, borderRadius: 22, backgroundColor: on ? DARK : c.line, alignItems: 'center', justifyContent: 'center' }}><Icon name="send" color={on ? '#fff' : c.soft} size={30} /></View>
        <T kind="title" style={{ fontSize: 34, lineHeight: 38, color: on ? DARK : c.soft }}>Send files</T>
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-end', backgroundColor: c.card, borderRadius: 30, padding: 6, paddingLeft: 20 }}>
        <TextInput multiline accessibilityLabel="Text for the PC" placeholder="Copy text to the PC" placeholderTextColor={c.soft} value={text} onChangeText={setText} style={[font.body, { flex: 1, color: c.ink, paddingVertical: 12, minHeight: 48, maxHeight: 140 }]} />
        <Round icon="send" label="Copy on the PC" off={!on || !text.trim()} onPress={give} back={c.act} front={c.onAct} />
      </View>
      {st.transfers.length > 0 && <Card>
        <T kind="head">Transfers</T>
        {st.transfers.slice(0, 12).map((t) => { const pct = t.size ? Math.round((t.got / t.size) * 100) : 0; const run = t.state === 'running'; return (
          <View key={t.id} style={s.line}>
            <Tile icon={t.state === 'done' ? 'check' : t.way === 'in' ? 'down' : 'send'} tone={run ? 'orange' : undefined} />
            <View style={{ flex: 1, gap: run ? 6 : 0 }}>
              <T numberOfLines={1}>{t.name}</T>
              {run ? <View accessibilityLabel={`${pct}%`} style={{ height: 10, borderRadius: 5, backgroundColor: c.line, overflow: 'hidden' }}><View style={{ height: 10, borderRadius: 5, width: `${pct}%`, backgroundColor: ORANGE }} /></View> : <T kind="small" soft>{t.state === 'done' ? size(t.size) : t.state === 'waiting' ? 'Waiting' : t.why ?? 'Stopped'}</T>}
            </View>
            {t.state === 'stopped' && t.retry ? <Round icon="retry" label={`Continue ${t.name}`} onPress={t.retry} back={c.act} front={c.onAct} /> : t.state !== 'done' ? <Round icon="close" label={`Cancel ${t.name}`} onPress={() => cancelTransfer(t.id)} back="transparent" front={c.soft} /> : null}
          </View>); })}
      </Card>}
      <Card>
        <Toggle icon="clip" label="Same clipboard" on={st.clipboard} set={setClipboard} />
        {st.clipboard && <Toggle icon="send" label="Send my copies by themselves" on={st.auto} set={askAuto} />}
        <Toggle icon="stay" label="Stay linked when closed" on={st.stay} set={setStay} />
      </Card>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}><T kind="head" style={{ flex: 1 }}>Your PC can open</T><Round icon="add" label="Share a folder" onPress={() => addFolder().catch((e) => say(messageOf(e)))} back={c.act} front={c.onAct} /></View>
        <View style={s.line}><Tile icon="photos" tone={st.photos ? 'sky' : undefined} /><T style={{ flex: 1 }}>Photos and videos</T>{st.photos ? <Icon name="check" color={c.ink} /> : <Pressable accessibilityRole="button" accessibilityLabel="Allow photos and videos" onPress={() => allowPhotos()} style={{ backgroundColor: c.act, borderRadius: 22, height: 44, paddingHorizontal: 18, justifyContent: 'center' }}><T style={{ color: c.onAct }}>Allow</T></Pressable>}</View>
        {st.folders.map((f) => <View key={f.uri} style={s.line}><Tile icon="files" tone="sky" /><T numberOfLines={1} style={{ flex: 1 }}>{f.name.replace(/^[^:]*:/, '').split('/').pop() || f.name}</T><Round icon="close" label={`Stop sharing ${f.name}`} onPress={() => removeFolder(f.uri)} back="transparent" front={c.soft} /></View>)}
      </Card>
      <Button wide label="Unlink" onPress={() => Alert.alert(`Unlink ${st.pcName}?`, 'You need a new code to link again.', [{ text: 'Keep' }, { text: 'Unlink', style: 'destructive', onPress: () => void unpair() }])} />
    </ScrollView>
  );
}
