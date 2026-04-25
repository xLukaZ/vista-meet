import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Meet in Matter",
  description: "Virtuelle Immobilien-Besichtigungen mit Live-Video und 3D-Avataren",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head />
      <body className="min-h-full flex flex-col">
        {/*
          Intercept Ably's "Connection closed" unhandled rejections before
          Next.js's dev-mode error overlay can display them. strategy="beforeInteractive"
          injects this before any framework JS; must not be inside <head> JSX.
        */}
        <Script
          id="ably-rejection-filter"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function(){window.addEventListener('unhandledrejection',function(e){var m=(e.reason&&e.reason.message)||String(e.reason||'');if(/connection closed/i.test(m)){e.preventDefault();e.stopImmediatePropagation();}},true);})();`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
