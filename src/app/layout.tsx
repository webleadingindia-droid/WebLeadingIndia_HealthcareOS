import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { StoreProvider } from "@/lib/store";

export const metadata: Metadata = { title: "Healthcare Revenue OS · WEB LEADING INDIA", description: "Recover More. Grow Smarter.", icons: { icon: "/icon.svg" } };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en-IN"><body><StoreProvider>{children}</StoreProvider></body></html>;
}
