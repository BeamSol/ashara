import type { Metadata, Viewport } from "next";
import "./globals.css";
import { I18nProvider } from "@/lib/i18n";
import { THEME_SCRIPT } from "@/lib/theme";

// Neutral tab title on every page (safety rule 9).
export const metadata: Metadata = { title: "Ashara", referrer: "no-referrer" };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

// When the pages are served from Vercel, calls to the service go through Vercel to an ngrok
// tunnel. ngrok's free plan answers browser requests with a warning page unless this header is
// sent, so add it to every same-origin fetch. Harmless anywhere else.
const TUNNEL_SCRIPT = `(function(){var f=window.fetch;window.fetch=function(i,o){try{var u=new URL(typeof i==="string"?i:i.url,location.href);if(u.origin===location.origin){o=o||{};var h=new Headers(o.headers||(typeof i!=="string"&&i.headers)||{});h.set("ngrok-skip-browser-warning","1");o.headers=h;}}catch(e){}return f.call(this,i,o);};})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="am" suppressHydrationWarning>
      <head>
        {/* Set light or dark before the first paint so the page does not flash. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: TUNNEL_SCRIPT }} />
      </head>
      <body>
        <I18nProvider>{children}</I18nProvider>
      </body>
    </html>
  );
}
