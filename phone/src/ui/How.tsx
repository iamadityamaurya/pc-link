import { useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openInfo, setAuto, showHow } from '../engine';
import { useStore } from '../store';
import { DARK, ORANGE, SKY, useTheme } from '../theme';
import { Button, Icon, Round, T } from './kit';

function Steps({ of, tone }: { of: [string, string?][]; tone: string }) {
  return <View style={{ gap: 14 }}>{of.map(([what, more], i) => (
    <View key={what} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: tone, alignItems: 'center', justifyContent: 'center' }}><T style={{ color: DARK }}>{i + 1}</T></View>
      <View style={{ flex: 1 }}><T>{what}</T>{more ? <T kind="small" soft>{more}</T> : null}</View>
    </View>))}</View>;
}
/** How to turn on automatic copies. Only the owner can do that, in the Android settings, so this shows the way there. */
export function How() {
  const c = useTheme();
  const pad = useSafeAreaInsets();
  const { how, auto } = useStore();
  const [stuck, setStuck] = useState(false);
  const close = () => { setStuck(false); showHow(false); };
  return (
    <Modal visible={how} transparent animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(23,17,14,0.55)' }}>
        <Pressable accessibilityElementsHidden importantForAccessibility="no" style={{ flex: 1, minHeight: pad.top + 24 }} onPress={close} />
        <View accessibilityViewIsModal style={{ flexShrink: 1, backgroundColor: c.bg, borderTopLeftRadius: 36, borderTopRightRadius: 36 }}>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 24, paddingBottom: pad.bottom + 20, gap: 20 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ width: 64, height: 64, borderRadius: 22, backgroundColor: auto ? SKY : ORANGE, alignItems: 'center', justifyContent: 'center' }}><Icon name={auto ? 'check' : 'clip'} color={DARK} size={32} /></View>
              <Round icon="close" label="Close" onPress={close} />
            </View>
            {auto ? <>
              <View style={{ gap: 6 }}><T kind="head">It is on</T><T soft>Copy text in any app, then paste it on your PC.</T></View>
              <Button wide tone="main" label="Done" onPress={close} />
            </> : stuck ? <>
              <View style={{ gap: 6 }}><T kind="head">If Android blocks it</T><T soft>Try to turn it on once first. Then:</T></View>
              <Steps tone={ORANGE} of={[['Tap Open app info below'], ['Tap ⋮ at the top right'], ['Tap Allow restricted settings'], ['Come back and try again']]} />
              <Button wide tone="main" label="Open app info" onPress={openInfo} />
              <Button wide label="Back" onPress={() => setStuck(false)} />
            </> : <>
              <View style={{ gap: 6 }}><T kind="head">Copy here, paste on your PC</T><T soft>Android needs you to allow this once.</T></View>
              <Steps tone={SKY} of={[['Tap Installed apps', 'Some phones call it Downloaded apps'], ['Tap PC Link copies'], ['Turn it on, then tap Allow']]} />
              <Button wide tone="main" label="Open settings" onPress={setAuto} />
              {Platform.OS === 'web' || Number(Platform.Version) >= 33 ? <Button wide label="Android blocks it?" onPress={() => setStuck(true)} /> : null}
              <T kind="small" soft>PC Link sees only the names of buttons you tap and short messages, to notice a copy. Copies marked as secret are skipped.</T>
            </>}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
