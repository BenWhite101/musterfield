import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/grenze-gotisch/index.css";
import "@fontsource-variable/cabin/index.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Musterfield", template: "%s | Musterfield" },
  description: "A lane card game where warriors from across history fight over five roads and the weather.",
};
export const viewport: Viewport = { themeColor: "#f2bd2c" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en-GB"><body>{children}</body></html>;
}
