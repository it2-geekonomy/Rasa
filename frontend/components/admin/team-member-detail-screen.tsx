"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, when } from "@/lib/admin/api";
import { teamMemberPublicHref, type PublicTeamMember } from "@/lib/rasa/team-members-api";
import { useAdmin } from "./admin-gate";
import { BackIcon, EyeIcon, formatEnum, Notice, Panel, primaryButtonClass, statusBadgeClass } from "./ui";

type TeamMemberDetail = Omit<PublicTeamMember, "events" | "photos"> & {
  updatedAt?: string;
  _count?: { events: number; photos: number };
  photos: { id: string; imageUrl: string }[];
  events?: {
    event: {
      id: string;
      title: string;
      status?: string;
      category?: string | null;
      bookingMode?: string | null;
    };
  }[];
};

export function TeamMemberDetailScreen({ memberId }: { memberId: string }) {
  const { token } = useAdmin();
  const [member, setMember] = useState<TeamMemberDetail | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ data: TeamMemberDetail }>(`/team-members/${memberId}`, { token, fresh: true })
      .then((result) => setMember(result.data))
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Could not load team member"));
  }, [memberId, token]);

  if (!member && !error) return <p className="text-sm text-muted">Loading team member…</p>;

  if (!member) {
    return (
      <div className="grid gap-4">
        <Link href="/admin/team-members" className="inline-flex items-center gap-1.5 text-sm font-medium text-plum no-underline hover:underline">
          <BackIcon />
          Team members
        </Link>
        <Notice>{error || "Team member not found."}</Notice>
      </div>
    );
  }

  const publicHref = teamMemberPublicHref(member);
  const linkedEvents = member.events ?? [];

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-4">
          {member.profileImage ? (
            <div className="size-20 shrink-0 overflow-hidden rounded-rasa border border-line bg-tint">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={member.profileImage} alt={member.name} className="size-full object-cover" />
            </div>
          ) : null}
          <div className="min-w-0">
            <Link
              href="/admin/team-members"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-plum/80 no-underline hover:text-plum hover:underline"
            >
              <BackIcon />
              Team members
            </Link>
            <h1 className="mt-1 font-display text-3xl text-plum">{member.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                  member.isActive
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-line bg-tint text-muted"
                }`}
              >
                {member.isActive ? "Active" : "Inactive"}
              </span>
              <span className="text-sm text-muted">{member.roleLabel}</span>
            </div>
          </div>
        </div>
        <TeamMemberActionLinks memberId={memberId} publicHref={publicHref} />
      </div>

      {error ? <Notice>{error}</Notice> : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
        <Panel title="Biography">
          {member.pageKind === "TEAM_PROFILE" && member.biography ? (
            <p className="max-w-3xl whitespace-pre-wrap text-sm leading-relaxed text-muted">{member.biography}</p>
          ) : member.cardSummary ? (
            <p className="max-w-3xl whitespace-pre-wrap text-sm leading-relaxed text-muted">{member.cardSummary}</p>
          ) : (
            <p className="text-sm text-muted">No biography added yet.</p>
          )}
        </Panel>

        <Panel title="Profile details">
          <dl className="divide-y divide-line text-sm">
            <div className="flex items-center justify-between gap-3 pb-2.5">
              <dt className="text-muted">Slug</dt>
              <dd>
                <code className="rounded bg-tint px-1.5 py-0.5 text-xs text-plum">{member.slug}</code>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-muted">Page type</dt>
              <dd className="font-medium text-plum">
                {member.pageKind === "ARTIST_LINK" ? `Artist · ${member.artistSlug}` : "Team profile"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-muted">On /team</dt>
              <dd>{member.showOnTeamPage ? "Yes" : "No"}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-muted">Sort order</dt>
              <dd className="tabular-nums">{member.sortOrder}</dd>
            </div>
            {member.updatedAt ? (
              <div className="flex items-center justify-between gap-3 pt-2.5">
                <dt className="text-muted">Updated</dt>
                <dd className="text-xs text-muted">{when(member.updatedAt)}</dd>
              </div>
            ) : null}
          </dl>
        </Panel>
      </div>

      <Panel title="Linked events">
        {linkedEvents.length > 0 ? (
          <div className="overflow-x-auto rounded-rasa border border-line">
            <table className="w-full text-left text-sm">
              <thead className="bg-tint2 text-plum">
                <tr>
                  <th className="px-3 py-2 font-medium">Event</th>
                  <th className="px-3 py-2 font-medium">Category</th>
                  <th className="px-3 py-2 font-medium">Mode</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {linkedEvents.map((entry) => (
                  <tr key={entry.event.id} className="border-t border-line hover:bg-tint/40">
                    <td className="px-3 py-2.5 font-medium text-plum">{entry.event.title}</td>
                    <td className="px-3 py-2.5">{entry.event.category ?? "—"}</td>
                    <td className="px-3 py-2.5">{formatEnum(entry.event.bookingMode ?? "")}</td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusBadgeClass(entry.event.status ?? "")}`}
                      >
                        {formatEnum(entry.event.status ?? "")}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <Link
                        href={`/admin/events/${entry.event.id}`}
                        aria-label={`View ${entry.event.title}`}
                        title="View event"
                        className="inline-flex size-8 items-center justify-center rounded-rasa text-plum hover:bg-tint"
                      >
                        <EyeIcon />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted">Not linked to any events yet. Link under Admin → Events → Team &amp; patrons.</p>
        )}
      </Panel>

      {member.pageKind === "TEAM_PROFILE" ? (
        <Panel title="Photo gallery">
          {member.photos.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {member.photos.map((photo, index) => (
                <div key={photo.id} className="overflow-hidden rounded-rasa border border-line bg-tint">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.imageUrl}
                    alt={`${member.name} photo ${index + 1}`}
                    className="aspect-[4/5] w-full object-cover"
                  />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">No gallery photos uploaded yet.</p>
          )}
        </Panel>
      ) : null}
    </>
  );
}

function TeamMemberActionLinks({ memberId, publicHref }: { memberId: string; publicHref: string | null }) {
  return (
    <div className="flex shrink-0 flex-wrap gap-2">
      {publicHref ? (
        <a
          href={publicHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-10 items-center rounded-rasa border border-line bg-white px-4 text-sm font-medium text-plum no-underline hover:bg-tint"
        >
          View public page
        </a>
      ) : null}
      <Link href={`/admin/team-members/${memberId}/edit`} className={`${primaryButtonClass} no-underline`}>
        Update
      </Link>
    </div>
  );
}