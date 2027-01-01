import { useState } from 'react';
import { Alert, Pressable, ScrollView, TextInput, View } from 'react-native';
import { addFolder, allowPhotos, cancelTransfer, pickAndSend, removeFolder, sendText, setAuto, setClipboard, setStay, showHow, unpair } from '../engine';
import { messageOf, say, useStore } from '../store';
import { c, font, size } from '../theme';
import { Group, Head, Icon, Paper, Round, Row, s, T, Toggle } from './kit';

const askAuto = (on: boolean) => on ? showHow(true) : Alert.alert('Stop sending copies?', 'In the next screen, tap Installed apps, then PC Link copies, and turn it off.',
  [{ text: 'Cancel' }, { text: 'Open settings', onPress: setAuto }]);
export function Share() {
  const st = useStore();
  const [text, setText] = useState('');
  const on = st.link === 'linked';
  const ready = on && Boolean(text.trim());
  const give = () => sendText(text).then((ok) => ok && setText(''));
  return (
    <View style={s.page}>
      <Head title="Share" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, gap: 12 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Pressable accessibilityRole="button" disabled={!on} onPress={() => pickAndSend().catch((e) => say(messageOf(e)))} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: on ? c.tint : c.card, borderRadius: 22, paddingHorizontal: 18, paddingVertical: 20, opacity: !on ? 0.5 : pressed ? 0.8 : 1 })}>
          <Icon name="share" color={on ? c.onTint : c.soft} size={27} />
          <View style={{ flex: 1 }}><T style={{ color: on ? c.onTint : c.soft }}>Send files</T><T kind="small" style={{ color: on ? c.softTint : c.soft }}>Photos, videos, anything</T></View>
        </Pressable>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', backgroundColor: c.card, borderRadius: 22, paddingLeft: 18, paddingRight: 6, paddingVertical: 6 }}>
          <TextInput multiline accessibilityLabel="Text for the PC" placeholder="Type text for the PC" placeholderTextColor={c.soft} selectionColor={c.blue} value={text} onChangeText={setText} style={[font.body, { flex: 1, color: c.ink, paddingVertical: 10, minHeight: 44, maxHeight: 140 }]} />
          <Round icon="send" label="Copy on the PC" off={!ready} onPress={give} back={ready ? c.blue : 'transparent'} front={ready ? c.onBlue : c.ink} />
        </View>
        {st.transfers.length > 0 && <Group name="Transfers">
          {st.transfers.slice(0, 12).map((t) => { const pct = t.size ? Math.round((t.got / t.size) * 100) : 0; const run = t.state === 'running'; return (
            <View key={t.id} style={[s.row, { paddingRight: 8 }]}>
              <Paper name={t.name} />
              <View style={{ flex: 1, gap: run ? 8 : 0 }}>
                <T numberOfLines={1} ellipsizeMode="middle">{t.name}</T>
                {run ? <View accessibilityLabel={`${pct}%`} style={{ height: 4, borderRadius: 2, backgroundColor: c.line, overflow: 'hidden' }}><View style={{ height: 4, borderRadius: 2, width: `${pct}%`, backgroundColor: c.blue }} /></View>
                  : <T kind="small" soft>{t.state === 'done' ? `${t.way === 'in' ? 'Saved' : 'Sent'} · ${size(t.size)}` : t.state === 'waiting' ? 'Waiting' : t.why ?? 'Stopped'}</T>}
              </View>
              {t.state === 'stopped' && t.retry ? <Round icon="retry" label={`Continue ${t.name}`} onPress={t.retry} back="transparent" front={c.blue} /> : t.state !== 'done' ? <Round icon="close" label={`Cancel ${t.name}`} onPress={() => cancelTransfer(t.id)} back="transparent" front={c.soft} /> : <View style={s.round}><Icon name="check" color={c.green} size={22} /></View>}
            </View>); })}
        </Group>}
        <Group>
          <Toggle icon="clip" label="Same clipboard" on={st.clipboard} set={setClipboard} />
          {st.clipboard && <Toggle icon="send" label="Send my copies" more="From any app" on={st.auto} set={askAuto} />}
          <Toggle icon="stay" label="Stay linked" more="When the app is closed" on={st.stay} set={setStay} />
        </Group>
        <Group name="Your PC can open">
          <Row icon="photos" title="Photos and videos">{st.photos ? <Icon name="check" color={c.green} size={22} /> : <Pressable accessibilityRole="button" accessibilityLabel="Allow photos and videos" hitSlop={4} onPress={() => allowPhotos()} style={({ pressed }) => ({ backgroundColor: pressed ? c.line : c.tint, borderRadius: 20, height: 40, paddingHorizontal: 18, justifyContent: 'center' })}><T style={{ color: c.onTint }}>Allow</T></Pressable>}</Row>
          {st.folders.map((f) => <Row key={f.uri} icon="files" title={f.name.replace(/^[^:]*:/, '').split('/').pop() || f.name}><View style={{ marginRight: -10 }}><Round icon="close" label={`Stop sharing ${f.name}`} onPress={() => removeFolder(f.uri)} back="transparent" front={c.soft} /></View></Row>)}
          <Row icon="add" title="Add a folder" color={c.blue} onPress={() => addFolder().catch((e) => say(messageOf(e)))} />
        </Group>
        <Group><Row icon="close" title={`Unlink ${st.pcName}`} color={c.red} onPress={() => Alert.alert(`Unlink ${st.pcName}?`, 'You need a new code to link again.', [{ text: 'Keep' }, { text: 'Unlink', style: 'destructive', onPress: () => void unpair() }])} /></Group>
      </ScrollView>
    </View>
  );
}
