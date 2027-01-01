/** Starts on the app's own dark background. Without this, Android shows Expo's placeholder picture first. */
const { withAndroidStyles } = require('expo/config-plugins');
module.exports = (config) => withAndroidStyles(config, (c) => {
  for (const style of c.modResults.resources.style) if (style.$.name === 'Theme.App.SplashScreen') style.item = [{ $: { name: 'android:windowBackground' }, _: '@color/activityBackground' }];
  return c;
});
