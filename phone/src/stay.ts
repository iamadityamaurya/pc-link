/** Keeps the link while the app is closed. Android shows a notification for as long as it does. */
import { AppState, PermissionsAndroid, Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { native } from './native';
import { get, listen, set } from './store';

const STORE = 'pc-link-stay';
export async function startStay() {
  set({ stay: (await SecureStore.getItemAsync(STORE)) !== 'off' });
  listen(() => { const s = get(); if (s.pcName) native.status(s.link === 'linked' ? `Linked with ${s.pcName}` : `Waiting for ${s.pcName}`); });
}
/** Matches the service to the setting. It runs only while a PC is paired. */
export async function applyStay(paired: boolean) {
  const on = paired && get().stay;
  native.stay(on);
  if (on && AppState.currentState === 'active' && Platform.OS === 'android' && Number(Platform.Version) >= 33) await PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS').then((r) => { if (r === 'granted' && get().stay) native.stay(true); }, () => {}); // shows the notification now
}
export function setStay(stay: boolean) {
  set({ stay });
  void SecureStore.setItemAsync(STORE, stay ? 'on' : 'off');
  void applyStay(true);
}
