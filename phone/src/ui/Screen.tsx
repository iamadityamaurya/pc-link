import { useEffect, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { ScreenView, screenStream, startScreen, stopScreen } from '../engine';
import { useStore } from '../store';
import { c } from '../theme';
import { Button, Head, Icon, s, T } from './kit';

const WORDS: Record<string, string> = { idle: '', starting: 'Starting', asking: 'Allow it on your PC.', denied: 'Sharing was not allowed on the PC.', stopped: 'Stopped.' };
export function Screen() {
  useKeepAwake();
  const { link } = useStore();
  const [state, setState] = useState('idle');
  const { width, height } = useWindowDimensions();
  const wide = width > height;
  useEffect(() => () => stopScreen(), []);
  const live = state === 'streaming' && link === 'linked';
  const busy = live || state === 'starting' || state === 'asking';
  return (
    <View style={s.page}>{!wide && <Head title="Screen" />}
    <View style={{ flex: 1, padding: wide ? 8 : 16, paddingTop: wide ? 8 : 0, gap: 16, flexDirection: wide ? 'row' : 'column', justifyContent: wide ? 'center' : 'flex-start' }}>
      <View style={{ aspectRatio: 16 / 9, ...(wide ? { height: '100%' } : { width: '100%' }), borderRadius: 22, overflow: 'hidden', backgroundColor: live ? '#000000' : c.card, justifyContent: 'center', alignItems: live ? undefined : 'center' }}>
        {live && screenStream ? <ScreenView stream={screenStream} /> : state === 'idle' ? <Icon name="screen" color={c.blue} size={56} /> : <T soft style={{ textAlign: 'center', padding: 24 }}>{WORDS[state] ?? state}</T>}
      </View>
      <View style={{ gap: 8, justifyContent: 'center' }}>
        <Button main={!busy} wide={!wide} off={link !== 'linked'} label={busy ? 'Stop' : 'Watch the PC'} onPress={() => { if (busy) { stopScreen(); setState('idle'); } else { setState('starting'); startScreen(setState); } }} />
        {!wide && <T kind="small" soft style={{ textAlign: 'center' }}>{live ? 'Turn the phone for a larger picture' : 'View only'}</T>}
      </View>
    </View></View>
  );
}
