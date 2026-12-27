import type { Metadata, Viewport } from "next";
import "@fontsource-variable/schibsted-grotesk/wght.css";
import "./style.css";
export const metadata: Metadata = { title: "PC Link: your PC and your phone, linked directly", description: "Open your PC on your phone and your phone on your PC. Files, photos, videos and the live screen over a direct encrypted link. Free and open source." };
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f3f5f4" }, { media: "(prefers-color-scheme: dark)", color: "#0d1412" }] };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
