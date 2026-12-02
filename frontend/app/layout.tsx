import { Suspense } from "react";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Header from "./layouts/Header";
import Footer from "./layouts/Footer";
import { ThemeProvider } from "./components/utils/ThemeProvider";
import AuthInitializer from "./components/AuthInitializer";
import QueryProvider from "./providers/QueryProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SwiftPY — The Modern Python Framework for Builders",
  description:
    "Fast. Powerful. Developer-Friendly. Build modern applications with confidence using SwiftPY.",
  icons: {
    icon: "/icon.png",
  },
};

const themeInitScript = `
  (function() {
    try {
      var saved = localStorage.getItem('swiftpy-theme');
      var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      if (saved === 'dark' || (!saved && prefersDark)) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    } catch (e) {}
  })();
`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased overflow-x-clip`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: themeInitScript }}
        />
      </head>
      <body className="min-h-full flex flex-col overflow-x-clip bg-background text-foreground transition-colors selection:bg-primary/20 selection:text-primary px-2 md:px-0">
        <QueryProvider>
          <ThemeProvider>
            <AuthInitializer />
            <Suspense
              fallback={<div className="h-18 border-b border-border bg-background/80" />}
            >
              <Header />
            </Suspense>
            <main className="flex-1 flex flex-col w-full min-w-0">{children}</main>
            <Suspense fallback={null}>
              <Footer />
            </Suspense>
          </ThemeProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
