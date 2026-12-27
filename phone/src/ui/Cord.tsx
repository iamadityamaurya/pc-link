/** The link, drawn as a cord between phone and PC: solid when direct, dotted while looking, cut when it failed. */
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { T } from './kit';

const Moving = Animated.createAnimatedComponent(Path);
export function Cord() {
  const c = useTheme();
  const st = useStore();
  const [w, setW] = useState(140);
  const shift = useRef(new Animated.Value(0)).current;
  const run = st.transfers.find((t) => t.state === 'running');
  const looking = st.link === 'looking' || st.link === 'starting' || st.link === 'offline';
  const moving = looking || Boolean(run);
  useEffect(() => {
    if (!moving) return;
    let loop: Animated.CompositeAnimation | undefined;
    AccessibilityInfo.isReduceMotionEnabled().then((still) => {
      if (still) return;
      shift.setValue(0);
      loop = Animated.loop(Animated.timing(shift, { toValue: run?.way === 'in' ? 28 : -28, duration: looking ? 1600 : 700, easing: Easing.linear, useNativeDriver: false }));
      loop.start();
    });
    return () => loop?.stop();
  }, [moving, looking, run?.way, shift]);
  const d = `M3 8 C ${w * 0.25} 8, ${w * 0.28} 25, ${w / 2} 25 S ${w * 0.75} 8, ${w - 3} 8`;
  const line = { fill: 'none', strokeWidth: 4, strokeLinecap: 'round' as const };
  const word = st.link === 'linked' ? (st.route === 'internet' ? 'Direct, internet' : st.route ? 'Direct, same network' : 'Direct') : st.link === 'offline' ? 'PC is off or away' : st.link === 'failed' ? 'No direct link' : 'Looking';
  return (
    <View style={{ flex: 1, alignItems: 'center' }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <Svg width={w} height={32}>
        {st.link === 'failed'
          ? <><Path d={`M3 8 C ${w * 0.2} 8, ${w * 0.25} 20, ${w * 0.4} 26`} stroke={c.soft} {...line} /><Path d={`M${w * 0.6} 26 C ${w * 0.75} 20, ${w * 0.8} 8, ${w - 3} 8`} stroke={c.soft} {...line} /></>
          : <Moving d={d} stroke={looking ? c.soft : c.cord} {...line} strokeDasharray={looking ? [1, 13] : undefined} strokeDashoffset={looking ? shift : 0} />}
        {run && st.link === 'linked' && <Moving d={d} stroke={c.bg} {...line} strokeWidth={2} strokeDasharray={[7, 21]} strokeDashoffset={shift} />}
      </Svg>
      <T kind="small" soft accessibilityLiveRegion="polite" numberOfLines={1}>{word}</T>
    </View>
  );
}
