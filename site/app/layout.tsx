import type { Metadata, Viewport } from "next";
import "@fontsource-variable/gabarito/wght.css";
import "./style.css";
export const metadata: Metadata = { title: "PC Link: your PC and your phone, linked directly", description: "Files, photos, clipboard and screen between your PC and phone. Direct, encrypted, free and open source." };
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ff5a1f" }, { media: "(prefers-color-scheme: dark)", color: "#ff5a1f" }] };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
