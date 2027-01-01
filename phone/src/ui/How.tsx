import { useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openInfo, setAuto, showHow } from '../engine';
import { useStore } from '../store';
import { c } from '../theme';
import { Button, Icon, Round, s, T } from './kit';

function Steps({ of }: { of: [string, string?][] }) {
  return <View style={s.group}>{of.map(([what, more], i) => (
    <View key={what} style={s.row}>
      <T style={{ color: c.blue, width: 20, textAlign: 'center' }}>{i + 1}</T>
      <View style={{ flex: 1 }}><T>{what}</T>{more ? <T kind="small" soft>{more}</T> : null}</View>
    </View>))}</View>;
}
/** How to turn on automatic copies. Only the owner can do that, in the Android settings, so this shows the way there. */
export function How() {
  const pad = useSafeAreaInsets();
  const { how, auto } = useStore();
  const [stuck, setStuck] = useState(false);
  const close = () => { setStuck(false); showHow(false); };
  return (
    <Modal visible={how} transparent animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' }}>
        <Pressable accessibilityElementsHidden importantForAccessibility="no" style={{ flex: 1, minHeight: pad.top + 24 }} onPress={close} />
        <View accessibilityViewIsModal style={{ flexShrink: 1, backgroundColor: c.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28 }}>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 24, paddingBottom: pad.bottom + 20, gap: 20 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Icon name={auto ? 'check' : 'clip'} color={c.blue} size={36} />
              <Round icon="close" label="Close" onPress={close} />
            </View>
            {auto ? <>
              <View style={{ gap: 6 }}><T kind="head">It is on</T><T soft>Copy text in any app, then paste it on your PC.</T></View>
              <Button wide main label="Done" onPress={close} />
            </> : stuck ? <>
              <View style={{ gap: 6 }}><T kind="head">If Android blocks it</T><T soft>Try to turn it on once first. Then:</T></View>
              <Steps of={[['Tap Open app info below'], ['Tap ⋮ at the top right'], ['Tap Allow restricted settings'], ['Come back and try again']]} />
              <Button wide main label="Open app info" onPress={openInfo} />
              <Button wide label="Back" onPress={() => setStuck(false)} />
            </> : <>
              <View style={{ gap: 6 }}><T kind="head">Copy here, paste on your PC</T><T soft>Android needs you to allow this once.</T></View>
              <Steps of={[['Tap Installed apps', 'Some phones call it Downloaded apps'], ['Tap PC Link copies'], ['Turn it on, then tap Allow']]} />
              <Button wide main label="Open settings" onPress={setAuto} />
              {Platform.OS === 'web' || Number(Platform.Version) >= 33 ? <Button wide label="Android blocks it?" onPress={() => setStuck(true)} /> : null}
              <T kind="small" soft>PC Link sees only the names of buttons you tap and short messages, to notice a copy. Copies marked as secret are skipped.</T>
            </>}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
