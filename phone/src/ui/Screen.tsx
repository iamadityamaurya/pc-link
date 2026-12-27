import { useEffect, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { ScreenView, screenStream, startScreen, stopScreen } from '../engine';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { Button, T } from './kit';

const WORDS: Record<string, string> = { idle: 'Watch what is on your PC. It only shows, it does not control.', starting: 'Starting', asking: 'Look at your PC. If it asks which screen to share, choose one and allow it.', denied: 'Sharing was not allowed on the PC.', stopped: 'Stopped.' };
export function Screen() {
  useKeepAwake();
  const c = useTheme();
  const { link } = useStore();
  const [state, setState] = useState('idle');
  const { width, height } = useWindowDimensions();
  const wide = width > height;
  useEffect(() => () => stopScreen(), []);
  const live = state === 'streaming' && link === 'linked';
  const busy = live || state === 'starting' || state === 'asking';
  return (
    <View style={{ flex: 1, padding: wide ? 8 : 20, gap: 16, flexDirection: wide ? 'row' : 'column', justifyContent: 'center' }}>
      <View style={{ aspectRatio: 16 / 9, ...(wide ? { height: '100%' } : { width: '100%' }), borderRadius: 14, overflow: 'hidden', backgroundColor: '#0a100e', justifyContent: 'center' }}>
        {live && screenStream ? <ScreenView stream={screenStream} /> : <T style={{ color: '#94a39d', textAlign: 'center', padding: 24 }}>{WORDS[state] ?? state}</T>}
      </View>
      <View style={{ gap: 8, justifyContent: 'center' }}>
        <Button main={!busy} wide={!wide} off={link !== 'linked'} label={busy ? 'Stop' : 'Show my PC screen'} onPress={() => { if (busy) { stopScreen(); setState('idle'); } else { setState('starting'); startScreen(setState); } }} />
        {!wide && <T kind="small" soft style={{ textAlign: 'center' }}>{live ? 'Turn the phone for a larger picture.' : ' '}</T>}
      </View>
    </View>
  );
}
