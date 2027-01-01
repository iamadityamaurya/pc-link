/** Graphite: always dark, one soft blue, light text weights. */
export const c = {
  bg: '#111315', card: '#1b1e21', press: '#25292d', line: '#343a40', bar: '#15181a', ink: '#e4e6e9', soft: '#949ba3',
  blue: '#a9c7f2', onBlue: '#111c2c', tint: '#223044', onTint: '#dce8fb', softTint: '#a3b7d3', green: '#6fcf97', red: '#f08a84',
};
/** Four sizes, two weights. */
export const font = {
  title: { fontFamily: 'Geist_500Medium', fontSize: 30, lineHeight: 38, letterSpacing: -0.3 },
  head: { fontFamily: 'Geist_500Medium', fontSize: 20, lineHeight: 27 },
  body: { fontFamily: 'Geist_400Regular', fontSize: 16, lineHeight: 22 },
  small: { fontFamily: 'Geist_400Regular', fontSize: 13, lineHeight: 18 },
};
export const size = (n = 0) => { const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0; while (n >= 1000 && i < 4) { n /= 1000; i++; } return `${i && n < 10 ? n.toFixed(1) : Math.round(n)} ${u[i]}`; };
export const day = (t: number) => { const d = new Date(t); return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }); };
/** The short type of a file and its colour. */
const KINDS: [RegExp, string][] = [[/^pdf$/, '#f08a84'], [/^(docx?|odt|rtf|txt|md|pages)$/, '#7fb0f5'], [/^(xlsx?|ods|csv|numbers)$/, '#7fcf9d'], [/^(pptx?|odp|key)$/, '#efb27c'], [/^(mp4|mkv|mov|avi|webm|mp3|m4a|wav|flac|ogg|opus)$/, '#c39bf0'], [/^(zip|rar|7z|tar|gz|tgz|apk|iso|deb|exe)$/, '#dccb8c']];
export const typeOf = (name: string) => { const e = name.includes('.') ? name.split('.').pop()!.toLowerCase() : ''; return { word: (e || 'file').slice(0, 4).toUpperCase(), color: KINDS.find(([r]) => r.test(e))?.[1] ?? '#a5adb5' }; };
