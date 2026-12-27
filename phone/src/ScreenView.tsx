import { RTCView, type MediaStream } from 'react-native-webrtc';
export const ScreenView = ({ stream }: { stream: unknown }) => <RTCView streamURL={(stream as MediaStream).toURL()} objectFit="contain" style={{ flex: 1 }} />;
