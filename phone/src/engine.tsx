/** Everything the screens can do. In a browser, engine.web.ts stands in with made-up data so the design can be worked on without a phone. */
export { start, pair, unpair, connect, rpcList, rpcRecent, sendText, startScreen, stopScreen, screenStream } from './link';
export { thumbUrl, fileUrl, look } from './local';
export { pickAndSend, saveToPhone, cancelTransfer } from './transfers';
export { addFolder, removeFolder, allowPhotos } from './serve';
export { setClipboard, setAuto, openInfo, showHow, offerAuto } from './clip';
export { setStay } from './stay';
export { ScreenView } from './ScreenView';
