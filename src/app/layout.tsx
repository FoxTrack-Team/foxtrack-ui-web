import type { Metadata, Viewport } from "next";
import { Vazirmatn } from "next/font/google";

import { AuthProvider } from "@/providers/auth-provider";
import { DirectionProvider } from "@/providers/direction-provider";
import { SyncProvider } from "@/providers/sync-provider";

import { BottomNav } from "@/components/bottom-nav";
import { Header } from "@/components/header";
import { SplashScreen } from "@/components/splash-screen";
import { UpdateChecker } from "@/components/update-checker";

import "./globals.css";

const vazir = Vazirmatn({
  display: "swap",
  subsets: ["arabic"],
  variable: "--font-vazir",
});

export const metadata: Metadata = {
  title: "FoxTrack",
  description: "Minimalist, modern, offline-first Todo List application",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    other: [
      {
        rel: "mask-icon",
        url: "/safari-pinned-tab.svg",
        color: "#F4561A",
      },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "FoxTrack",
  },
};

export const viewport: Viewport = {
  initialScale: 1,
  themeColor: "#f97316",
  viewportFit: "cover",
  width: "device-width",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html suppressHydrationWarning className={vazir.variable} lang="en">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var savedTheme = localStorage.getItem('foxtrack-theme');
                  var isDark = savedTheme === 'dark' || ((!savedTheme || savedTheme === 'system') && window.matchMedia('(prefers-color-scheme: dark)').matches);
                  if (isDark) {
                    document.documentElement.classList.add('dark');
                  } else {
                    document.documentElement.classList.remove('dark');
                  }

                  var savedLang = localStorage.getItem('foxtrack-language') || 'en';
                  document.documentElement.lang = savedLang;
                  document.documentElement.dir = savedLang === 'fa' ? 'rtl' : 'ltr';
                } catch (_) {}
              })();
            `,
          }}
        />
      </head>
      <body className="min-h-screen antialiased">
        <DirectionProvider>
          <AuthProvider>
            <SyncProvider>
              <SplashScreen />
              <main className="min-h-screen bg-[#F2F2F7] pb-[calc(10rem+env(safe-area-inset-bottom))] text-neutral-900 transition-colors sm:pb-40 dark:bg-neutral-950 dark:text-neutral-100">
                <div className="mx-auto max-w-xl pt-[calc(env(safe-area-inset-top)+1rem)] pe-[max(1rem,env(safe-area-inset-right))] pb-6 ps-[max(1rem,env(safe-area-inset-left))] sm:px-6 sm:pt-10 sm:pb-10">
                  <Header />
                  <div className="animate-page-enter">{children}</div>
                </div>
              </main>
              <BottomNav />
              <UpdateChecker />
            </SyncProvider>
          </AuthProvider>
        </DirectionProvider>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
                window.addEventListener('load', () => {
                  navigator.serviceWorker.register('/sw.js').catch(err => {
                    console.error('ServiceWorker registration failed: ', err);
                  });
                });
              }
            `,
          }}
        />
      </body>
    </html>
  );
}
