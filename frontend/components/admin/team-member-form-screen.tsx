"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/admin/api";
import type { PublicTeamMember, TeamMemberPageKind } from "@/lib/rasa/team-members-api";
import { useAdmin } from "./admin-gate";
import { GalleryUploadField, ImageUploadField } from "./image-upload";
import { BackIcon, fieldClass, labelClass, Notice, Panel, primaryButtonClass, quietButtonClass } from "./ui";

const PAGE_KINDS: { value: TeamMemberPageKind; label: string }[] = [
  { value: "TEAM_PROFILE", label: "Standalone team page (/team/slug)" },
  { value: "ARTIST_LINK", label: "Link to existing artist (/artists/slug)" },
];

type FormState = {
  name: string;
  slug: string;
  roleLabel: string;
  headline: string;
  cardSummary: string;
  biography: string;
  profileImage: string;
  imageKey: string;
  imageObjectPosition: string;
  sortOrder: number;
  showOnTeamPage: boolean;
  pageKind: TeamMemberPageKind;
  artistSlug: string;
  isActive: boolean;
  photoUrls: string[];
};

const EMPTY: FormState = {
  name: "",
  slug: "",
  roleLabel: "",
  headline: "",
  cardSummary: "",
  biography: "",
  profileImage: "",
  imageKey: "",
  imageObjectPosition: "50% 30%",
  sortOrder: 0,
  showOnTeamPage: true,
  pageKind: "TEAM_PROFILE",
  artistSlug: "",
  isActive: true,
  photoUrls: [],
};

export function TeamMemberFormScreen({ memberId }: { memberId?: string }) {
  const { token } = useAdmin();
  const router = useRouter();
  const isEdit = Boolean(memberId);
  const [ready, setReady] = useState(!isEdit);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState<FormState>(EMPTY);

  useEffect(() => {
    if (!memberId) return;
    api<{ data: PublicTeamMember & { photos?: { imageUrl: string }[] } }>(
      `/team-members/${memberId}`,
      { token, fresh: true },
    )
      .then((result) => {
        const m = result.data;
        setForm({
          name: m.name,
          slug: m.slug,
          roleLabel: m.roleLabel,
          headline: m.headline ?? "",
          cardSummary: m.cardSummary ?? "",
          biography: m.biography ?? "",
          profileImage: m.profileImage ?? "",
          imageKey: m.imageKey ?? "",
          imageObjectPosition: m.imageObjectPosition,
          sortOrder: m.sortOrder,
          showOnTeamPage: m.showOnTeamPage,
          pageKind: m.pageKind,
          artistSlug: m.artistSlug ?? "",
          isActive: m.isActive,
          photoUrls: (m.photos ?? []).map((p) => p.imageUrl),
        });
        setReady(true);
      })
      .catch((caught) =>
        setError(caught instanceof Error ? caught.message : "Could not load team member"),
      );
  }, [memberId, token]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!form.name.trim() || !form.roleLabel.trim()) {
      setError("Name and designation are required.");
      return;
    }
    if (form.pageKind === "ARTIST_LINK" && !form.artistSlug.trim()) {
      setError("Artist slug is required when linking to an artist page.");
      return;
    }

    setPending(true);
    setError("");

    const body = {
      name: form.name.trim(),
      ...(form.slug.trim() ? { slug: form.slug.trim() } : {}),
      roleLabel: form.roleLabel.trim(),
      headline: form.headline.trim() || undefined,
      cardSummary: form.cardSummary.trim() || undefined,
      biography: form.biography.trim() || undefined,
      profileImage: form.profileImage.trim() || undefined,
      imageKey: form.imageKey.trim() || undefined,
      imageObjectPosition: form.imageObjectPosition.trim() || "50% 30%",
      sortOrder: form.sortOrder,
      showOnTeamPage: form.showOnTeamPage,
      pageKind: form.pageKind,
      artistSlug: form.pageKind === "ARTIST_LINK" ? form.artistSlug.trim() : undefined,
      isActive: form.isActive,
      photoUrls: form.photoUrls,
    };

    try {
      if (isEdit && memberId) {
        await api(`/team-members/${memberId}`, { method: "PATCH", token, body });
        router.replace(`/admin/team-members/${memberId}`);
      } else {
        const created = await api<{ data: { id: string } }>("/team-members", { method: "POST", token, body });
        router.replace(`/admin/team-members/${created.data.id}`);
      }
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not save the team member");
      setPending(false);
    }
  }

  if (!ready && !error) return <p className="text-sm text-muted">Loading team member…</p>;

  const backHref = isEdit && memberId ? `/admin/team-members/${memberId}` : "/admin/team-members";

  return (
    <>
      <div>
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-plum/80 no-underline hover:text-plum hover:underline"
        >
          <BackIcon />
          {isEdit ? "Team member" : "Team members"}
        </Link>
        <h1 className="mt-1 font-display text-3xl text-plum">
          {isEdit ? "Update team member" : "Create team member"}
        </h1>
      </div>

      {error ? <Notice>{error}</Notice> : null}

      <Panel title={form.name || "Team member details"}>
        <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
          <label className={labelClass}>
            Name
            <input
              className={fieldClass}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </label>
          <label className={labelClass}>
            Designation / role
            <input
              className={fieldClass}
              value={form.roleLabel}
              onChange={(e) => setForm({ ...form, roleLabel: e.target.value })}
              placeholder="Festival Patron & Advisor"
              required
            />
          </label>
          <label className={labelClass}>
            URL slug (optional)
            <input
              className={fieldClass}
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              placeholder="dr-bs-ajaikumar"
            />
          </label>
          <label className={labelClass}>
            Page type
            <select
              className={fieldClass}
              value={form.pageKind}
              onChange={(e) => setForm({ ...form, pageKind: e.target.value as TeamMemberPageKind })}
            >
              {PAGE_KINDS.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </select>
          </label>
          {form.pageKind === "ARTIST_LINK" ? (
            <label className={labelClass}>
              Artist slug
              <input
                className={fieldClass}
                value={form.artistSlug}
                onChange={(e) => setForm({ ...form, artistSlug: e.target.value })}
                placeholder="aagnika"
              />
            </label>
          ) : null}
          <div className="md:col-span-2">
            <ImageUploadField
              label="Profile image"
              value={form.profileImage}
              onChange={(profileImage) => setForm({ ...form, profileImage })}
              token={token}
              folder="team"
            />
          </div>
          <label className={labelClass}>
            Static image key (optional)
            <input
              className={fieldClass}
              value={form.imageKey}
              onChange={(e) => setForm({ ...form, imageKey: e.target.value })}
              placeholder="bsa — used when no upload"
            />
          </label>
          <label className={labelClass}>
            Image focal point
            <input
              className={fieldClass}
              value={form.imageObjectPosition}
              onChange={(e) => setForm({ ...form, imageObjectPosition: e.target.value })}
            />
          </label>
          <label className={`${labelClass} md:col-span-2`}>
            Card summary (/team grid)
            <textarea
              className={`${fieldClass} min-h-24`}
              value={form.cardSummary}
              onChange={(e) => setForm({ ...form, cardSummary: e.target.value })}
            />
          </label>
          {form.pageKind === "TEAM_PROFILE" ? (
            <>
              <label className={`${labelClass} md:col-span-2`}>
                Headline (under name on profile)
                <textarea
                  className={`${fieldClass} min-h-20`}
                  value={form.headline}
                  onChange={(e) => setForm({ ...form, headline: e.target.value })}
                />
              </label>
              <label className={`${labelClass} md:col-span-2`}>
                Biography
                <textarea
                  className={`${fieldClass} min-h-32`}
                  value={form.biography}
                  onChange={(e) => setForm({ ...form, biography: e.target.value })}
                />
              </label>
            </>
          ) : null}
          <label className={labelClass}>
            Sort order
            <input
              type="number"
              className={fieldClass}
              value={form.sortOrder}
              onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) || 0 })}
            />
          </label>
          <div className="flex flex-col justify-end gap-2 py-1 text-sm text-ink">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                className="size-4 accent-plum"
                checked={form.showOnTeamPage}
                onChange={(e) => setForm({ ...form, showOnTeamPage: e.target.checked })}
              />
              Show on /team
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                className="size-4 accent-plum"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              />
              Active
            </label>
          </div>
          {form.pageKind === "TEAM_PROFILE" ? (
            <div className="md:col-span-2">
              <GalleryUploadField
                label="Gallery photos"
                urls={form.photoUrls}
                onChange={(photoUrls) => setForm({ ...form, photoUrls })}
                token={token}
                folder="team"
              />
            </div>
          ) : null}
          <p className="md:col-span-2 text-xs text-muted">
            Programme links: open the event under Admin → Events and assign this person under Team &amp; patrons.
          </p>
          <div className="flex gap-2 md:col-span-2">
            <button className={primaryButtonClass} type="submit" disabled={pending || !ready}>
              {pending ? "Saving…" : isEdit ? "Update team member" : "Create team member"}
            </button>
            <Link href={backHref} className={`${quietButtonClass} no-underline`}>
              Cancel
            </Link>
          </div>
        </form>
      </Panel>
    </>
  );
}