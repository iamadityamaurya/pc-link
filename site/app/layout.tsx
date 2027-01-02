import type { Metadata, Viewport } from "next";
import "@fontsource-variable/geist/wght.css";
import "./style.css";
export const metadata: Metadata = { title: "PC Link: your PC and your phone, linked directly", description: "Files, photos, clipboard and screen between your PC and phone. Direct, encrypted, free and open source." };
export const viewport: Viewport = { themeColor: "#111315", colorScheme: "dark" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
