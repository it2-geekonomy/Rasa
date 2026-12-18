"use client";

import { useEffect, useMemo, useState } from "react";
import { api, type PageMeta } from "@/lib/admin/api";
import type { PublicTeamMember } from "@/lib/rasa/team-members-api";
import { fieldClass } from "./ui";

export function TeamMemberPicker({
  token,
  selectedIds,
  onChange,
}: {
  token: string;
  selectedIds: string[];
  onChange: (nextIds: string[]) => void;
}) {
  const [members, setMembers] = useState<PublicTeamMember[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancel = false;
    api<{ data: PublicTeamMember[]; meta: PageMeta }>("/team-members?limit=100&isActive=true", {
      token,
    })
      .then((res) => {
        if (!cancel) setMembers(res.data);
      })
      .catch((caught) => {
        if (!cancel) setError(caught instanceof Error ? caught.message : "Could not load team members");
      });
    return () => {
      cancel = true;
    };
  }, [token]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.roleLabel.toLowerCase().includes(q) ||
        m.slug.toLowerCase().includes(q),
    );
  }, [members, query]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedObjects = useMemo(
    () => members.filter((m) => selectedSet.has(m.id)),
    [selectedIds, members, selectedSet],
  );

  function toggle(id: string) {
    if (selectedSet.has(id)) {
      onChange(selectedIds.filter((x) => x !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  }

  return (
    <div className="grid gap-2 text-sm text-muted">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span>Selected ({selectedIds.length})</span>
        <input
          className={`${fieldClass} max-w-xs`}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search team members…"
        />
      </div>

      {selectedObjects.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {selectedObjects.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => toggle(m.id)}
              className="inline-flex items-center gap-1.5 rounded-full border border-plum/25 bg-tint2 px-2.5 py-1 text-xs font-medium text-plum hover:bg-tint"
              title="Click to remove"
            >
              {m.name}
              <span aria-hidden>×</span>
            </button>
          ))}
        </div>
      ) : null}

      {error ? <p className="text-xs text-burg">{error}</p> : null}

      <div className="grid max-h-56 grid-cols-1 gap-1.5 overflow-y-auto rounded-rasa border border-line bg-tint/30 p-2 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.length === 0 ? (
          <p className="col-span-full px-2 py-3 text-xs">
            No team members yet — add one under Admin → Team members (not Artists).
          </p>
        ) : (
          filtered.map((m) => {
            const checked = selectedSet.has(m.id);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => toggle(m.id)}
                className={`flex items-start gap-2 rounded-rasa border px-2.5 py-2 text-left transition ${
                  checked ? "border-plum bg-tint2" : "border-line bg-white hover:border-plum/40"
                }`}
              >
                <span
                  className={`mt-0.5 size-4 shrink-0 rounded border ${
                    checked ? "border-plum bg-plum" : "border-line bg-white"
                  }`}
                  aria-hidden
                />
                <span className="min-w-0">
                  <span className="block truncate font-medium text-plum">{m.name}</span>
                  <span className="block truncate text-xs">{m.roleLabel}</span>
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}