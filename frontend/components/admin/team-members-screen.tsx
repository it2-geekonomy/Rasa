"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, type PageMeta } from "@/lib/admin/api";
import { teamMemberPublicHref, type PublicTeamMember } from "@/lib/rasa/team-members-api";
import { useAdmin } from "./admin-gate";
import { Notice, PaginationBar, primaryButtonClass, quietButtonClass } from "./ui";

const PAGE_SIZE = 20;

export function TeamMembersScreen() {
  const { token } = useAdmin();
  const [rows, setRows] = useState<PublicTeamMember[]>([]);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancel = false;
    api<{ data: PublicTeamMember[]; meta: PageMeta }>(
      `/team-members?limit=${PAGE_SIZE}&page=${page}`,
      { token, fresh: true },
    )
      .then((result) => {
        if (!cancel) {
          setRows(result.data);
          setMeta(result.meta);
          setError("");
        }
      })
      .catch((caught) => {
        if (!cancel) setError(caught instanceof Error ? caught.message : "Could not load team members");
      });
    return () => {
      cancel = true;
    };
  }, [token, page]);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl text-plum">Team members</h1>
          <p className="mt-1 text-sm text-muted">
            Festival team & patrons — separate from Artists. Cards on /team; profiles at /team/slug.
          </p>
        </div>
        <Link href="/admin/team-members/new" className={primaryButtonClass}>
          Add team member
        </Link>
      </div>

      {error ? <Notice>{error}</Notice> : null}

      <div className="overflow-x-auto rounded-rasa border border-line bg-white">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-line bg-tint text-muted">
              <th className="px-3 py-2.5 font-medium">Name</th>
              <th className="px-3 py-2.5 font-medium">Role</th>
              <th className="px-3 py-2.5 font-medium">Page</th>
              <th className="px-3 py-2.5 font-medium">Order</th>
              <th className="px-3 py-2.5 font-medium" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => {
              const href = teamMemberPublicHref(row);
              return (
                <tr key={row.id}>
                  <td className="px-3 py-2.5 font-medium text-plum">{row.name}</td>
                  <td className="px-3 py-2.5 text-muted">{row.roleLabel}</td>
                  <td className="px-3 py-2.5 text-xs text-muted">
                    {row.pageKind === "ARTIST_LINK" ? `Artist · ${row.artistSlug}` : `/team/${row.slug}`}
                  </td>
                  <td className="px-3 py-2.5 tabular-nums">{row.sortOrder}</td>
                  <td className="px-3 py-2.5 text-right">
                    {href ? (
                      <a href={href} target="_blank" rel="noopener noreferrer" className="mr-2 text-xs text-plum underline">
                        View
                      </a>
                    ) : null}
                    <Link href={`/admin/team-members/${row.id}/edit`} className={quietButtonClass}>
                      Edit
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {meta ? (
        <PaginationBar
          page={page}
          totalPages={meta.totalPages}
          total={meta.total}
          limit={meta.limit}
          onPageChange={setPage}
        />
      ) : null}
    </div>
  );
}