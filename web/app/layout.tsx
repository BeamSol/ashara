import type { Metadata, Viewport } from "next";
import "./globals.css";
import { I18nProvider } from "@/lib/i18n";

// Neutral tab title on every page (safety rule 9).
export const metadata: Metadata = { title: "Ashara", referrer: "no-referrer" };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="am">
      <body>
        <I18nProvider>{children}</I18nProvider>
      </body>
    </html>
  );
}
