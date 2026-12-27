import { useCallback, useEffect, useState } from 'react';
import { BackHandler, FlatList, Pressable, RefreshControl, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { rpcList, rpcRecent, thumbUrl } from '../engine';
import { messageOf, useStore } from '../store';
import { day, size, useTheme } from '../theme';
import type { Item } from '../types';
import { Button, Icon, Note, s, T } from './kit';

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

export function Files({ open }: { open: (items: Item[], at: number) => void }) {
  const c = useTheme();
  const [path, setPath] = useState('/');
  const load = useCallback(() => rpcList(path), [path]);
  const { items, error, again, clear } = useItems(load);
  const go = (p: string) => { clear(); setPath(p); };
  const parts = path.split('/').filter(Boolean);
  const up = '/' + parts.slice(0, -1).join('/');
  useEffect(() => { const b = BackHandler.addEventListener('hardwareBackPress', () => { if (path === '/') return false; go(up); return true; }); return () => b.remove(); });
  const files = (items ?? []).filter((i) => !i.dir);
  return (
    <View style={s.page}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, minHeight: 56, gap: 4 }}>
        {parts.length > 0 && <Pressable accessibilityRole="button" accessibilityLabel="Up one folder" hitSlop={12} onPress={() => go(up)} style={{ marginLeft: -8, padding: 4 }}><Icon name="back" color={c.ink} /></Pressable>}
        <T kind="head" numberOfLines={1} style={{ flex: 1 }}>{parts.at(-1) ?? 'Folders on your PC'}</T>
      </View>
      {error ? <Note title="Could not open this" action={<Button label="Try again" onPress={again} />}>{error}</Note>
        : items && !items.length ? <Note title={path === '/' ? 'Nothing shared yet' : 'This folder is empty'}>{path === '/' ? 'On the PC Link page on your computer, choose Share a folder.' : 'Files you put here on the PC show up in this list.'}</Note>
        : <FlatList data={items ?? []} keyExtractor={(i) => i.path} contentContainerStyle={{ paddingBottom: 24 }} refreshControl={<RefreshControl refreshing={false} onRefresh={again} tintColor={c.cord} colors={[c.cord]} />}
            renderItem={({ item: i }) => (
              <Pressable accessibilityRole="button" onPress={() => (i.dir ? go(i.path) : open(files, files.indexOf(i)))} style={({ pressed }) => [s.row, pressed && { backgroundColor: c.card }]}>
                <View style={{ width: 48, height: 48, borderRadius: 10, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: i.dir ? 'transparent' : c.line }}>
                  {i.dir ? <Icon name="files" color={c.ink} size={30} /> : i.kind === 'image' || i.kind === 'video' ? <Thumb item={i} side={48} /> : <T kind="small">{(i.name.includes('.') ? i.name.split('.').pop()! : 'file').slice(0, 4).toUpperCase()}</T>}
                </View>
                <View style={{ flex: 1 }}><T numberOfLines={1}>{i.name}</T>{!i.dir && <T kind="small" soft>{size(i.size)}, {day(i.time ?? 0)}</T>}</View>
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
  const side = (width - (cols - 1) * 3) / cols;
  if (error) return <Note title="Could not load these" action={<Button label="Try again" onPress={again} />}>{error}</Note>;
  if (items && !items.length) return <Note title="No photos or videos yet">They come from the folders you share on your PC.</Note>;
  return (
    <FlatList key={cols} numColumns={cols} data={items ?? []} keyExtractor={(i) => i.path} columnWrapperStyle={{ gap: 3 }} contentContainerStyle={{ gap: 3 }} windowSize={7}
      ListHeaderComponent={<View style={{ paddingHorizontal: 20, minHeight: 56, justifyContent: 'center' }}><T kind="head">Newest on your PC</T></View>}
      refreshControl={<RefreshControl refreshing={false} onRefresh={again} tintColor={c.cord} colors={[c.cord]} />}
      renderItem={({ item: i, index }) => (
        <Pressable accessibilityRole="imagebutton" accessibilityLabel={i.name} onPress={() => open(items!, index)} style={{ width: side, height: side, backgroundColor: c.line }}>
          <Thumb item={i} side={side} />
          {i.kind === 'video' && <View style={{ position: 'absolute', left: 6, bottom: 6, backgroundColor: '#10201ccc', borderRadius: 6, paddingHorizontal: 7 }}><T kind="small" style={{ color: '#fff' }}>Video</T></View>}
        </Pressable>)} />
  );
}
