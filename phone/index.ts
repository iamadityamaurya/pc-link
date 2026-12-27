import { registerRootComponent } from 'expo';

import { AppRegistry, Platform } from 'react-native';

import App from './App';
import { start } from './src/engine';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);

// The background service runs this, with or without a screen. It never ends, which keeps the app's timers going.
if (Platform.OS === 'android') AppRegistry.registerHeadlessTask('PcLinkStay', () => async () => { void start(); await new Promise(() => {}); });
