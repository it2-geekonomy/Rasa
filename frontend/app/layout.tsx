import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AnalyticsGuardScript } from "@/components/rasa/AnalyticsGuardScript";
import { ClarityHeadScript } from "@/components/rasa/ClarityHeadScript";
import { Providers } from "@/components/rasa/Providers";
import { SiteFrame } from "@/components/rasa/SiteFrame";
import { getSiteOrigin, rasaSeo } from "@/lib/rasa/metadata";

const homeMeta = rasaSeo("home");

export const metadata: Metadata = {
  metadataBase: new URL(getSiteOrigin()),
  title: homeMeta.title,
  description: homeMeta.description,
  alternates: homeMeta.alternates,
  openGraph: homeMeta.openGraph,
  icons: {
    icon: "/images/favicon.png",
    shortcut: "/images/favicon.png",
    apple: "/images/favicon.png",
  },
  applicationName: "RASA, Roots to Rhythm",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#3f1441",
  colorScheme: "light",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <ClarityHeadScript />
      </head>
      <body className="flex min-h-dvh flex-col font-body text-ink antialiased">
        <AnalyticsGuardScript />
        <Suspense fallback={null}>
          <Providers>
            <SiteFrame>{children}</SiteFrame>
          </Providers>
        </Suspense>
      </body>
    </html>
  );
}