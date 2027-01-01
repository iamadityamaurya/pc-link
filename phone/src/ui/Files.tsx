import { useCallback, useEffect, useState } from 'react';
import { BackHandler, FlatList, Pressable, RefreshControl, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Path } from 'react-native-svg';
import { rpcList, rpcRecent, thumbUrl } from '../engine';
import { messageOf, useStore } from '../store';
import { DARK, day, size, useTheme } from '../theme';
import type { Item } from '../types';
import { Button, Icon, Note, Round, s, T, Tile } from './kit';

function useItems(load: () => Promise<Item[]>) {
  const { link } = useStore();
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState('');
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (link !== 'linked') return;
    let live = true;
    setError('');
    load().then((l) => live && setItems(l), (e) => live && setError(messageOf(e)));
    return () => { live = false; };
  }, [link, load, turn]);
  return { items, error, again: () => setTurn((t) => t + 1), clear: () => setItems(null) };
}
const Thumb = ({ item, side }: { item: Item; side: number }) => <Image source={thumbUrl(item.path)} cachePolicy="memory" recyclingKey={item.path} contentFit="cover" style={{ width: side, height: side }} />;

/** `covered`: a file is shown on top, so the back button is not for this list. */
export function Files({ open, covered }: { open: (items: Item[], at: number) => void; covered: boolean }) {
  const c = useTheme();
  const [path, setPath] = useState('/');
  const load = useCallback(() => rpcList(path), [path]);
  const { items, error, again, clear } = useItems(load);
  const go = (p: string) => { clear(); setPath(p); };
  const parts = path.split('/').filter(Boolean);
  const up = '/' + parts.slice(0, -1).join('/');
  useEffect(() => { if (covered) return; const b = BackHandler.addEventListener('hardwareBackPress', () => { if (path === '/') return false; go(up); return true; }); return () => b.remove(); });
  const files = (items ?? []).filter((i) => !i.dir);
  return (
    <View style={s.page}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, minHeight: 64, gap: 14 }}>
        {parts.length > 0 && <Round icon="back" label="Up one folder" onPress={() => go(up)} />}
        <T kind="head" numberOfLines={1} style={{ flex: 1 }}>{parts.at(-1) ?? 'PC folders'}</T>
      </View>
      {error ? <Note icon="files" title="Could not open this" action={<Button label="Try again" onPress={again} />}>{error}</Note>
        : items && !items.length ? <Note icon="files" title={path === '/' ? 'Nothing shared yet' : 'Empty folder'}>{path === '/' ? 'Share a folder on the PC page.' : undefined}</Note>
        : <FlatList data={items ?? []} keyExtractor={(i) => i.path} contentContainerStyle={{ paddingBottom: 24 }} refreshControl={<RefreshControl refreshing={false} onRefresh={again} tintColor={c.cord} colors={[c.cord]} />}
            renderItem={({ item: i }) => (
              <Pressable accessibilityRole="button" onPress={() => (i.dir ? go(i.path) : open(files, files.indexOf(i)))} style={({ pressed }) => [s.row, pressed && { backgroundColor: c.card }]}>
                <Tile icon={i.dir ? 'files' : undefined} tone={i.dir ? 'sky' : undefined}>{i.kind === 'image' || i.kind === 'video' ? <Thumb item={i} side={52} /> : <T kind="small">{(i.name.includes('.') ? i.name.split('.').pop()! : 'file').slice(0, 4).toUpperCase()}</T>}</Tile>
                <View style={{ flex: 1 }}><T numberOfLines={1}>{i.name}</T>{!i.dir && <T kind="small" soft>{size(i.size)}, {day(i.time ?? 0)}</T>}</View>{i.dir && <Icon name="next" color={c.soft} size={20} />}
              </Pressable>)} />}
    </View>
  );
}

export function Photos({ open }: { open: (items: Item[], at: number) => void }) {
  const c = useTheme();
  const load = useCallback(() => rpcRecent(), []);
  const { items, error, again } = useItems(load);
  const { width } = useWindowDimensions();
  const cols = Math.max(3, Math.floor(width / 150));
  const side = (width - 24 - (cols - 1) * 6) / cols;
  if (error) return <Note icon="photos" title="Could not load these" action={<Button label="Try again" onPress={again} />}>{error}</Note>;
  if (items && !items.length) return <Note icon="photos" title="No photos yet">Share a folder on the PC page.</Note>;
  return (
    <FlatList key={cols} numColumns={cols} data={items ?? []} keyExtractor={(i) => i.path} columnWrapperStyle={{ gap: 6 }} contentContainerStyle={{ gap: 6, paddingHorizontal: 12, paddingBottom: 12 }} windowSize={7}
      ListHeaderComponent={<View style={{ paddingHorizontal: 8, minHeight: 58, justifyContent: 'center' }}><T kind="head">PC photos</T></View>}
      refreshControl={<RefreshControl refreshing={false} onRefresh={again} tintColor={c.cord} colors={[c.cord]} />}
      renderItem={({ item: i, index }) => (
        <Pressable accessibilityRole="imagebutton" accessibilityLabel={i.name} onPress={() => open(items!, index)} style={{ width: side, height: side, borderRadius: 18, overflow: 'hidden', backgroundColor: c.card }}>
          <Thumb item={i} side={side} />
          {i.kind === 'video' && <View style={{ position: 'absolute', left: 8, bottom: 8, width: 30, height: 30, borderRadius: 15, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}><Svg width={16} height={16} viewBox="0 0 24 24"><Path d="M8 4l12 8-12 8z" fill={DARK} /></Svg></View>}
        </Pressable>)} />
  );
}
