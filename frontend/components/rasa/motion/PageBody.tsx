"use client";

import type { ReactNode } from "react";
import { ScrollSection } from "./ScrollSection";

/** One clean scroll-in for page content below the hero (GSAP ScrollTrigger). */
export function PageBody({
  children,
  className,
  instant,
}: {
  children: ReactNode;
  className?: string;
  /** No hide-until-scroll — use for About ↔ Team sub-nav (avoids blank bleed between tabs). */
  instant?: boolean;
}) {
  if (instant) {
    return <div className={className}>{children}</div>;
  }
  return <ScrollSection className={className}>{children}</ScrollSection>;
}