"use client";

import { useMemo } from "react";
import { Panel } from "./ui";

export type PageRow = {
  pagePath: string;
  activeUsers: number;
  screenPageViews: number;
};

export type EventRow = {
  eventName: string;
  totalUsers: number;
  eventCount: number;
};

function fmtNum(n: number) {
  return new Intl.NumberFormat("en-IN").format(Math.round(n));
}

const TABLE_WRAP =
  "overflow-x-auto rounded-rasa border border-line bg-white";

const TABLE_SCROLL =
  "max-h-[min(70vh,40rem)] overflow-y-auto overscroll-contain";

const TH =
  "sticky top-0 z-10 border-b border-line bg-tint2 px-3 py-2.5 text-left text-xs font-semibold tracking-wide text-plum uppercase";

const TD_NUM =
  "whitespace-nowrap px-3 py-2.5 text-right text-sm font-medium tabular-nums text-plum";

export function TopPagesEngagementPanel({
  pages,
  rangeLabel,
}: {
  pages: PageRow[];
  rangeLabel: string;
}) {
  const maxViews = useMemo(
    () => Math.max(1, ...pages.map((p) => p.screenPageViews)),
    [pages],
  );

  if (pages.length === 0) {
    return (
      <Panel title="Pages people visited">
        <p className="text-sm text-muted">No page data for {rangeLabel.toLowerCase()}.</p>
      </Panel>
    );
  }

  return (
    <Panel title="Pages people visited">
      <p className="-mt-3 mb-3 text-sm text-muted">
        Each row is the exact URL path from Google Analytics ({rangeLabel.toLowerCase()}). Paths
        are shown for reference only — not links.
      </p>
      <div className={TABLE_WRAP}>
        <div className={TABLE_SCROLL}>
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead>
              <tr>
                <th className={`${TH} w-12 text-right`}>#</th>
                <th className={TH}>Page path (URL)</th>
                <th className={`${TH} w-28 text-right`}>Views</th>
                <th className={`${TH} w-28 text-right`}>Users</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {pages.map((row, rank) => {
                const barPct = Math.max(2, Math.round((row.screenPageViews / maxViews) * 100));
                return (
                  <tr key={`${rank}-${row.pagePath}`} className="align-top hover:bg-tint/40">
                    <td className="px-3 py-2.5 text-right text-sm tabular-nums text-muted">
                      {rank + 1}
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="font-mono text-xs leading-relaxed break-all text-ink sm:text-sm">
                        {row.pagePath}
                      </p>
                      <div
                        className="mt-2 h-2 max-w-md overflow-hidden rounded-full bg-tint"
                        aria-hidden
                      >
                        <div
                          className="h-full rounded-full bg-plum/80"
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                    </td>
                    <td className={TD_NUM}>{fmtNum(row.screenPageViews)}</td>
                    <td className={TD_NUM}>{fmtNum(row.activeUsers)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </Panel>
  );
}

export function TopEventsEngagementPanel({
  events,
  rangeLabel,
}: {
  events: EventRow[];
  rangeLabel: string;
}) {
  const maxCount = useMemo(() => Math.max(1, ...events.map((e) => e.eventCount)), [events]);

  if (events.length === 0) {
    return (
      <Panel title="Events on the site">
        <p className="text-sm text-muted">No events for {rangeLabel.toLowerCase()}.</p>
      </Panel>
    );
  }

  return (
    <Panel title="Events on the site">
      <p className="-mt-3 mb-3 text-sm text-muted">
        Actions tracked in GA4 ({rangeLabel.toLowerCase()}).
      </p>
      <div className={TABLE_WRAP}>
        <div className={TABLE_SCROLL}>
          <table className="w-full min-w-[480px] border-collapse text-left">
            <thead>
              <tr>
                <th className={TH}>Event name</th>
                <th className={`${TH} w-32 text-right`}>Event count</th>
                <th className={`${TH} w-32 text-right`}>Users</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {events.map((row) => {
                const barPct = Math.max(2, Math.round((row.eventCount / maxCount) * 100));
                return (
                  <tr key={row.eventName} className="align-top hover:bg-tint/40">
                    <td className="px-3 py-2.5">
                      <p className="font-mono text-xs leading-relaxed break-all text-ink sm:text-sm">
                        {row.eventName}
                      </p>
                      <div
                        className="mt-2 h-2 max-w-xs overflow-hidden rounded-full bg-tint"
                        aria-hidden
                      >
                        <div
                          className="h-full rounded-full bg-burg/75"
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                    </td>
                    <td className={TD_NUM}>{fmtNum(row.eventCount)}</td>
                    <td className={TD_NUM}>
                      {row.totalUsers > 0 ? fmtNum(row.totalUsers) : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </Panel>
  );
}