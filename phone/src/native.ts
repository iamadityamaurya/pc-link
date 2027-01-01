/** The app's own Android code, in modules/clip. */
import { requireNativeModule } from 'expo';

export type Given = { text: string; time: number; picked: boolean; auto?: boolean };
export const native = requireNativeModule<{
  /** Does not read the text, so Android shows no "pasted from your clipboard" message for it. Null while the app is not in front. */
  peek(): { time: number; text: boolean; secret: boolean } | null;
  text(): string | null;
  given(): Given | null;
  look(url: string, name: string, size: number): boolean;
  auto(): boolean;
  openAuto(): void;
  stay(on: boolean): void;
  status(text: string): void;
  addListener(event: 'wake' | 'give', f: () => void): unknown;
  /** Moves nothing: copies a finished file to the gallery or Downloads. False when this Android is too old for it. */
  keep(path: string, name: string): Promise<boolean>;
}>('PcLinkClip');
