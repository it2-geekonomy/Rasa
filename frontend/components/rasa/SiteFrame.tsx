"use client";

import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { BackgroundAudio } from "./BackgroundAudio";
import { FloatingCartBar } from "./FloatingCartBar";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

export function SiteFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const admin = pathname.startsWith("/admin");

  useEffect(() => {
    if (pathname === "/team" || pathname.startsWith("/team/")) {
      window.scrollTo(0, 0);
    }
  }, [pathname]);

  if (admin) return children;

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="min-w-0 flex-1">{children}</main>
      <BackgroundAudio />
      <FloatingCartBar />
      <SiteFooter />
    </div>
  );
}
