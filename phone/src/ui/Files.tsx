import { useCallback, useEffect, useState } from 'react';
import { BackHandler, FlatList, Pressable, RefreshControl, TextInput, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { rpcList, rpcRecent, saveToPhone, thumbUrl } from '../engine';
import { messageOf, say, useStore } from '../store';
import { c, day, font, size } from '../theme';
import type { Item } from '../types';
import { Button, Head, Icon, Note, Paper, Round, s, T } from './kit';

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
  const [path, setPath] = useState('/');
  const [find, setFind] = useState<string | null>(null); // null: not searching
  const load = useCallback(() => rpcList(path), [path]);
  const { items, error, again, clear } = useItems(load);
  const go = (p: string) => { clear(); setFind(null); setPath(p); };
  const parts = path.split('/').filter(Boolean);
  const up = '/' + parts.slice(0, -1).join('/');
  useEffect(() => { if (covered) return; const b = BackHandler.addEventListener('hardwareBackPress', () => { if (find !== null) { setFind(null); return true; } if (path === '/') return false; go(up); return true; }); return () => b.remove(); });
  const want = (find ?? '').trim().toLowerCase();
  const list = (items ?? []).filter((i) => i.name.toLowerCase().includes(want));
  const files = list.filter((i) => !i.dir);
  return (
    <View style={s.page}>
      <Head title={parts.at(-1) ?? 'Files'} back={parts.length ? () => go(up) : undefined}>
        {parts.length > 0 && items?.length ? <Round icon={find === null ? 'search' : 'close'} label={find === null ? 'Search this folder' : 'Stop searching'} onPress={() => setFind(find === null ? '' : null)} back="transparent" /> : null}
      </Head>
      {find !== null && <TextInput autoFocus autoCorrect={false} accessibilityLabel="Search this folder" placeholder="Search this folder" placeholderTextColor={c.soft} selectionColor={c.blue} value={find} onChangeText={setFind} style={[font.body, { color: c.ink, backgroundColor: c.card, borderRadius: 22, marginHorizontal: 16, marginBottom: 12, paddingHorizontal: 20, minHeight: 52 }]} />}
      {error ? <Note icon="files" title="Could not open this" action={<Button label="Try again" onPress={again} />}>{error}</Note>
        : items && !items.length ? <Note icon="files" title={path === '/' ? 'Nothing shared yet' : 'Empty folder'}>{path === '/' ? 'Share a folder on the PC page.' : undefined}</Note>
        : items && !list.length ? <Note icon="search" title="Nothing with that name" />
        : <FlatList data={list} keyExtractor={(i) => i.path} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }} refreshControl={<RefreshControl refreshing={false} onRefresh={again} tintColor={c.blue} colors={[c.blue]} progressBackgroundColor={c.card} />}
            renderItem={({ item: i, index }) => {
              // folders and files are two groups, each with round ends
              const first = !index || Boolean(list[index - 1].dir) !== Boolean(i.dir), last = index === list.length - 1 || Boolean(list[index + 1].dir) !== Boolean(i.dir);
              const ends = { borderTopLeftRadius: first ? 22 : 0, borderTopRightRadius: first ? 22 : 0, borderBottomLeftRadius: last ? 22 : 0, borderBottomRightRadius: last ? 22 : 0 };
              return (
                <View style={[{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.card, marginTop: first && index ? 12 : 0, paddingTop: first ? 4 : 0, paddingBottom: last ? 4 : 0, overflow: 'hidden' }, ends]}>
                  <Pressable accessibilityRole="button" onPress={() => (i.dir ? go(i.path) : open(files, files.indexOf(i)))} style={({ pressed }) => [s.row, { flex: 1, paddingRight: i.dir ? 18 : 4 }, pressed && { backgroundColor: c.press }]}>
                    <View style={{ width: 36, alignItems: 'center' }}>{i.dir ? <Icon name="files" color={c.blue} size={27} /> : i.kind === 'image' || i.kind === 'video' ? <View style={{ borderRadius: 10, overflow: 'hidden', backgroundColor: c.line }}><Thumb item={i} side={38} /></View> : <Paper name={i.name} />}</View>
                    <View style={{ flex: 1 }}><T numberOfLines={1} ellipsizeMode="middle">{i.name}</T>{!i.dir && <T kind="small" soft>{size(i.size)} · {day(i.time ?? 0)}</T>}</View>{i.dir && <Icon name="next" color={c.soft} size={20} />}
                  </Pressable>
                  {!i.dir && <View style={{ paddingRight: 8 }}><Round icon="save" label={`Save ${i.name}`} back="transparent" front={c.soft} onPress={() => { saveToPhone(i); say('Saving to this phone'); }} /></View>}
                </View>);
            }} />}
    </View>
  );
}

export function Photos({ open }: { open: (items: Item[], at: number) => void }) {
  const load = useCallback(() => rpcRecent(), []);
  const { items, error, again } = useItems(load);
  const { width } = useWindowDimensions();
  const cols = Math.max(3, Math.floor(width / 150));
  const side = (width - 32 - (cols - 1) * 4) / cols;
  return (
    <View style={s.page}>
      <Head title="Photos" />
      {error ? <Note icon="photos" title="Could not load these" action={<Button label="Try again" onPress={again} />}>{error}</Note>
        : items && !items.length ? <Note icon="photos" title="No photos yet">Share a folder on the PC page.</Note>
        : <View style={{ flex: 1, marginHorizontal: 16, borderTopLeftRadius: 22, borderTopRightRadius: 22, overflow: 'hidden' }}><FlatList key={cols} showsVerticalScrollIndicator={false} numColumns={cols} data={items ?? []} keyExtractor={(i) => i.path} columnWrapperStyle={{ gap: 4 }} contentContainerStyle={{ gap: 4, paddingBottom: 12 }} windowSize={7}
            refreshControl={<RefreshControl refreshing={false} onRefresh={again} tintColor={c.blue} colors={[c.blue]} progressBackgroundColor={c.card} />}
            renderItem={({ item: i, index }) => (
              <Pressable accessibilityRole="imagebutton" accessibilityLabel={i.name} onPress={() => open(items!, index)} style={({ pressed }) => ({ width: side, height: side, borderRadius: 8, overflow: 'hidden', backgroundColor: c.card, opacity: pressed ? 0.7 : 1 })}>
                <Thumb item={i} side={side} />
                {i.kind === 'video' && <View style={{ position: 'absolute', right: 6, bottom: 6, width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(17,19,21,0.65)', alignItems: 'center', justifyContent: 'center' }}><Icon name="play" size={16} fill={c.ink} /></View>}
              </Pressable>)} /></View>}
    </View>
  );
}
