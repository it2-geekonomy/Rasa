import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";
import { Ga4HeadScripts, GtmBodyNoScript } from "@/components/rasa/Ga4HeadScripts";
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
        <Ga4HeadScripts />
        <Script
          id="ms-clarity"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window, document, "clarity", "script", "zquxwx24df");`,
          }}
        />
      </head>
      <body className="flex min-h-dvh flex-col font-body text-ink antialiased">
        <GtmBodyNoScript />
        <Suspense fallback={null}>
          <Providers>
            <SiteFrame>{children}</SiteFrame>
          </Providers>
        </Suspense>
      </body>
    </html>
  );
}