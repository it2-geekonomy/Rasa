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
        <span>Team &amp; patrons ({selectedIds.length} selected)</span>
        <input
          className={`${fieldClass} max-w-xs`}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search team members…"
        />
      </div>
      <p className="text-xs">
        Links on the programme card go to <strong className="text-plum">/team/slug</strong> (not Artists).
      </p>
      {error ? <p className="text-burg">{error}</p> : null}
      <div className="max-h-48 overflow-y-auto rounded-rasa border border-line bg-white p-2">
        {filtered.length === 0 ? (
          <p className="px-2 py-3 text-xs">No team members — add them under Admin → Team members.</p>
        ) : (
          <ul className="grid gap-1">
            {filtered.map((m) => (
              <li key={m.id}>
                <label className="flex cursor-pointer items-start gap-2 rounded-rasa px-2 py-1.5 hover:bg-tint">
                  <input type="checkbox" checked={selectedSet.has(m.id)} onChange={() => toggle(m.id)} />
                  <span>
                    <span className="font-medium text-plum">{m.name}</span>
                    <span className="block text-xs">{m.roleLabel}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}