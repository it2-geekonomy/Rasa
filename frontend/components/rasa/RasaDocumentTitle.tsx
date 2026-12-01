"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { seoDocumentTitle } from "@/lib/rasa/metadata";

/** Keeps `document.title` in sync with SEO titles on client navigations (mobile tabs). */
export function RasaDocumentTitle() {
  const pathname = usePathname();

  useEffect(() => {
    document.title = seoDocumentTitle(pathname);
  }, [pathname]);

  return null;
}