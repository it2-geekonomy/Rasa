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

  function patch<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!form.name.trim() || !form.roleLabel.trim()) {
      setError("Name and role label are required.");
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
        router.push("/admin/team-members");
      } else {
        await api("/team-members", { method: "POST", token, body });
        router.push("/admin/team-members");
      }
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Save failed");
      setPending(false);
    }
  }

  if (!ready) {
    return <p className="text-muted">Loading…</p>;
  }

  return (
    <form onSubmit={submit} className="grid max-w-3xl gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/admin/team-members" className={quietButtonClass}>
          <BackIcon /> Team members
        </Link>
        <h1 className="font-display text-2xl text-plum">
          {isEdit ? "Edit team member" : "Add team member"}
        </h1>
      </div>

      {error ? <Notice>{error}</Notice> : null}

      <Panel title="Identity">
        <p className="-mt-2 mb-4 text-sm text-muted">
          <strong>Not Artists.</strong> Patrons, advisors, and speakers get their own page at{" "}
          <code className="text-plum">/team/your-slug</code> (same layout as artist profiles). To show
          them on a <strong>performance</strong> in the programme, open that event under Admin → Events
          and tick them under <strong>Team &amp; patrons</strong> — no URLs to paste here.
        </p>
        <div className="grid gap-4">
          <label className={labelClass}>
            Name
            <input className={fieldClass} value={form.name} onChange={(e) => patch("name", e.target.value)} required />
          </label>
          <label className={labelClass}>
            URL slug (optional)
            <input className={fieldClass} value={form.slug} onChange={(e) => patch("slug", e.target.value)} placeholder="dr-bs-ajaikumar" />
          </label>
          <label className={labelClass}>
            Role on team card
            <input className={fieldClass} value={form.roleLabel} onChange={(e) => patch("roleLabel", e.target.value)} placeholder="Festival Patron & Advisor" required />
          </label>
          <label className={labelClass}>
            Page type
            <select className={fieldClass} value={form.pageKind} onChange={(e) => patch("pageKind", e.target.value as TeamMemberPageKind)}>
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
              <input className={fieldClass} value={form.artistSlug} onChange={(e) => patch("artistSlug", e.target.value)} placeholder="aagnika" />
            </label>
          ) : null}
        </div>
      </Panel>

      <Panel title="Team card & photo">
        <div className="grid gap-4">
          <label className={labelClass}>
            Card summary
            <textarea className={fieldClass} rows={3} value={form.cardSummary} onChange={(e) => patch("cardSummary", e.target.value)} />
          </label>
          <ImageUploadField
            label="Profile photo (upload)"
            folder="team"
            token={token}
            value={form.profileImage}
            onChange={(v) => patch("profileImage", v)}
          />
          <label className={labelClass}>
            Or static image key (img-map)
            <input className={fieldClass} value={form.imageKey} onChange={(e) => patch("imageKey", e.target.value)} placeholder="bsa" />
          </label>
          <label className={labelClass}>
            Image focal point
            <input className={fieldClass} value={form.imageObjectPosition} onChange={(e) => patch("imageObjectPosition", e.target.value)} />
          </label>
          <label className={labelClass}>
            Sort order
            <input type="number" className={fieldClass} value={form.sortOrder} onChange={(e) => patch("sortOrder", Number(e.target.value) || 0)} />
          </label>
        </div>
      </Panel>

      {form.pageKind === "TEAM_PROFILE" ? (
        <Panel title="Standalone profile page">
          <div className="grid gap-4">
            <label className={labelClass}>
              Headline (under name on profile — one line per row)
              <textarea className={fieldClass} rows={5} value={form.headline} onChange={(e) => patch("headline", e.target.value)} />
            </label>
            <label className={labelClass}>
              Full biography
              <textarea className={fieldClass} rows={10} value={form.biography} onChange={(e) => patch("biography", e.target.value)} />
            </label>
          </div>
        </Panel>
      ) : null}

      {form.pageKind === "TEAM_PROFILE" ? (
        <Panel title="Gallery photos">
          <p className="-mt-2 mb-4 text-sm text-muted">
            Same as Artists — extra photos below the bio on the public /team profile.
          </p>
          <GalleryUploadField
            label="Gallery photos"
            urls={form.photoUrls}
            onChange={(photoUrls) => patch("photoUrls", photoUrls)}
            token={token}
            folder="team"
          />
        </Panel>
      ) : null}

      <Panel title="Visibility">
        <div className="flex flex-wrap gap-6 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={form.showOnTeamPage} onChange={(e) => patch("showOnTeamPage", e.target.checked)} />
            Show on /team
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={form.isActive} onChange={(e) => patch("isActive", e.target.checked)} />
            Active
          </label>
        </div>
      </Panel>

      <button type="submit" className={primaryButtonClass} disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </button>
    </form>
  );
}