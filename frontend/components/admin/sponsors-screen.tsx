"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError, type PageMeta } from "@/lib/admin/api";
import {
  ALL_SPONSOR_TIERS,
  resolveSponsorLogoUrl,
  SPONSOR_TIER_MAP,
  type PublicSponsor,
  type SponsorTier,
} from "@/lib/rasa/sponsors-api";
import { useAdmin } from "./admin-gate";
import {
  fieldClass,
  Notice,
  PaginationBar,
  primaryButtonClass,
  quietButtonClass,
} from "./ui";

const PAGE_SIZE = 20;

export function SponsorsScreen() {
  const { token } = useAdmin();
  const [rows, setRows] = useState<PublicSponsor[]>([]);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [tierFilter, setTierFilter] = useState<"" | SponsorTier>("");
  const [activeFilter, setActiveFilter] = useState("");
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancel = false;
    const query = new URLSearchParams({
      limit: String(PAGE_SIZE),
      page: String(page),
    });
    if (search.trim()) query.set("search", search.trim());
    if (tierFilter) query.set("tier", tierFilter);
    if (activeFilter) query.set("isActive", activeFilter);

    const load = () => {
      api<{ data: PublicSponsor[]; meta: PageMeta }>(`/sponsors?${query}`, { token, fresh: true })
        .then((result) => {
          if (!cancel) {
            setRows(result.data);
            setMeta(result.meta);
            setError("");
          }
        })
        .catch((caught) => {
          if (!cancel) setError(caught instanceof Error ? caught.message : "Could not load sponsors");
        });
    };

    if (!search.trim()) {
      load();
      return () => {
        cancel = true;
      };
    }

    const handle = window.setTimeout(load, 200);
    return () => {
      cancel = true;
      window.clearTimeout(handle);
    };
  }, [token, page, search, tierFilter, activeFilter, refreshKey]);

  const toggleActive = useCallback(
    async (sponsor: PublicSponsor) => {
      setBusyId(sponsor.id);
      setError("");
      try {
        await api(`/sponsors/${sponsor.id}`, {
          method: "PATCH",
          token,
          body: { isActive: !sponsor.isActive },
        });
        setRefreshKey((k) => k + 1);
      } catch (caught) {
        setError(caught instanceof ApiError ? caught.message : "Could not update sponsor status");
      } finally {
        setBusyId(null);
      }
    },
    [token],
  );

  const deleteSponsor = useCallback(
    async (sponsor: PublicSponsor) => {
      if (!window.confirm(`Delete sponsor "${sponsor.name}"?`)) return;
      setBusyId(sponsor.id);
      setError("");
      try {
        await api(`/sponsors/${sponsor.id}`, { method: "DELETE", token });
        setRefreshKey((k) => k + 1);
      } catch (caught) {
        setError(caught instanceof ApiError ? caught.message : "Could not delete sponsor");
      } finally {
        setBusyId(null);
      }
    },
    [token],
  );

  const totalPages = Math.max(meta?.totalPages ?? 1, 1);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl text-plum">Sponsors & Partners</h1>
          <p className="mt-1 text-sm text-muted">
            {meta ? `${meta.total} sponsor${meta.total === 1 ? "" : "s"}` : "Loading sponsors…"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            className={`${fieldClass} !w-full sm:!w-48 shrink-0`}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search sponsor…"
          />
          <select
            className={`${fieldClass} !w-auto shrink-0`}
            value={tierFilter}
            onChange={(event) => {
              setTierFilter(event.target.value as "" | SponsorTier);
              setPage(1);
            }}
            aria-label="Filter by tier"
          >
            <option value="">All tiers</option>
            {ALL_SPONSOR_TIERS.map((tier) => (
              <option key={tier.key} value={tier.key}>
                {tier.label}
              </option>
            ))}
          </select>
          <select
            className={`${fieldClass} !w-auto shrink-0`}
            value={activeFilter}
            onChange={(event) => {
              setActiveFilter(event.target.value);
              setPage(1);
            }}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
          <Link href="/sponsors" target="_blank" className={`${quietButtonClass} shrink-0 no-underline`}>
            Public page
          </Link>
          <Link href="/admin/sponsors/new" className={`${primaryButtonClass} shrink-0 no-underline`}>
            Add sponsor
          </Link>
        </div>
      </div>

      {error ? <Notice>{error}</Notice> : null}

      <div className="overflow-x-auto rounded-rasa border border-line bg-white">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-tint2 text-plum">
            <tr>
              <th className="px-3 py-2 font-medium">Sponsor</th>
              <th className="px-3 py-2 font-medium">Tier</th>
              <th className="px-3 py-2 font-medium">Order</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const tierInfo = SPONSOR_TIER_MAP[row.tier];
              const resolvedLogo = resolveSponsorLogoUrl(row.logoUrl);
              const busy = busyId === row.id;
              return (
                <tr key={row.id} className="border-t border-line hover:bg-tint/40">
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-white p-1.5">
                        {resolvedLogo ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={resolvedLogo}
                            alt={row.name}
                            className="max-h-full max-w-full object-contain"
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-plum">{row.name}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-tint/60 px-2.5 py-0.5 text-xs font-medium text-plum">
                      <span
                        className="inline-block size-2 rounded-full"
                        style={{ backgroundColor: tierInfo?.accent ?? "#5b1f5d" }}
                        aria-hidden="true"
                      />
                      {row.tier === "CUSTOM_PARTNER" && row.partnerLabel
                        ? row.partnerLabel
                        : tierInfo?.label ?? row.tier}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 tabular-nums text-muted">{row.displayOrder}</td>
                  <td className="px-3 py-2.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void toggleActive(row)}
                      title={row.isActive ? "Click to hide from public page" : "Click to show on public page"}
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium transition disabled:opacity-50 ${
                        row.isActive
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                          : "border-line bg-tint text-muted hover:bg-tint2"
                      }`}
                    >
                      {row.isActive ? "Active" : "Inactive"}
                    </button>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/admin/sponsors/${row.id}/edit`}
                        className={`${quietButtonClass} !px-3 !py-1 text-xs no-underline`}
                      >
                        Edit
                      </Link>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void deleteSponsor(row)}
                        className="rounded-rasa border border-line bg-white px-3 py-1 text-xs text-burg hover:bg-[#fbe7ea] disabled:opacity-50"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 ? (
              <tr>
                <td className="px-3 py-6 text-center text-muted" colSpan={5}>
                  No sponsors found.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {meta ? (
        <PaginationBar
          page={page}
          totalPages={totalPages}
          total={meta.total}
          limit={PAGE_SIZE}
          onPageChange={setPage}
        />
      ) : null}
    </>
  );
}
