import type { Metadata } from "next";
import "@fontsource-variable/schibsted-grotesk/wght.css";
import "./style.css";
export const metadata: Metadata = { title: "PC Link", description: "Your phone and this PC, linked directly" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
