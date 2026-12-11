import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminAnalyticsOptOut } from "@/components/admin/admin-analytics-opt-out";
import { AdminGate } from "@/components/admin/admin-gate";

export const instant = false;

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AdminGate>
      <AdminAnalyticsOptOut />
      {children}
    </AdminGate>
  );
}
