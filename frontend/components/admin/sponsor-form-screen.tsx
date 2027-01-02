"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/admin/api";
import {
  ALL_SPONSOR_TIERS,
  type PublicSponsor,
  type SponsorTier,
} from "@/lib/rasa/sponsors-api";
import { useAdmin } from "./admin-gate";
import { ImageUploadField } from "./image-upload";
import {
  BackIcon,
  fieldClass,
  labelClass,
  Notice,
  Panel,
  primaryButtonClass,
  quietButtonClass,
} from "./ui";

const INITIAL_FORM: {
  name: string;
  tier: SponsorTier;
  partnerLabel: string;
  logoUrl: string;
  displayOrder: number;
  isActive: boolean;
} = {
  name: "",
  tier: "ROOTS_PARTNER",
  partnerLabel: "",
  logoUrl: "",
  displayOrder: 0,
  isActive: true,
};

export function SponsorFormScreen({ sponsorId }: { sponsorId?: string }) {
  const { token } = useAdmin();
  const router = useRouter();
  const isEdit = Boolean(sponsorId);
  const [ready, setReady] = useState(!isEdit);
  const [pending, setPending] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState(INITIAL_FORM);

  useEffect(() => {
    if (!sponsorId) return;
    api<{ data: PublicSponsor }>(`/sponsors/${sponsorId}`, { token, fresh: true })
      .then((result) => {
        const s = result.data;
        setForm({
          name: s.name,
          tier: s.tier,
          partnerLabel: s.partnerLabel ?? "",
          logoUrl: s.logoUrl,
          displayOrder: s.displayOrder,
          isActive: s.isActive,
        });
        setReady(true);
      })
      .catch((caught) =>
        setError(caught instanceof Error ? caught.message : "Could not load the sponsor"),
      );
  }, [sponsorId, token]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (form.tier === "CUSTOM_PARTNER" && !form.partnerLabel.trim()) {
      setError("Please enter a custom partner title (e.g. Travel Partner, Media Partner).");
      return;
    }
    if (!form.logoUrl.trim()) {
      setError("Please upload a sponsor logo.");
      return;
    }

    setPending(true);
    setError("");
    const body = {
      name: form.name.trim(),
      tier: form.tier,
      partnerLabel: form.tier === "CUSTOM_PARTNER" ? form.partnerLabel.trim() : "",
      logoUrl: form.logoUrl.trim(),
      displayOrder: Number.isFinite(form.displayOrder) ? form.displayOrder : 0,
      isActive: form.isActive,
    };

    try {
      if (isEdit && sponsorId) {
        await api(`/sponsors/${sponsorId}`, { method: "PATCH", token, body });
      } else {
        await api("/sponsors", { method: "POST", token, body });
        setForm(INITIAL_FORM);
        setPending(false);
        setError("");
      }
      router.replace("/admin/sponsors");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not save sponsor");
      setPending(false);
    }
  }

  async function handleDelete() {
    if (!sponsorId) return;
    if (!window.confirm(`Delete sponsor "${form.name}"?`)) return;
    setDeleting(true);
    setError("");
    try {
      await api(`/sponsors/${sponsorId}`, { method: "DELETE", token });
      router.replace("/admin/sponsors");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not delete sponsor");
      setDeleting(false);
    }
  }

  if (!ready && !error) return <p className="text-sm text-muted">Loading sponsor…</p>;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link
            href="/admin/sponsors"
            onClick={() => {
              if (!isEdit) {
                setForm(INITIAL_FORM);
                setError("");
              }
            }}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-plum/80 no-underline hover:text-plum hover:underline"
          >
            <BackIcon />
            Sponsors & Partners
          </Link>
          <h1 className="mt-1 font-display text-3xl text-plum">
            {isEdit ? "Update sponsor" : "Add sponsor"}
          </h1>
        </div>
        {isEdit ? (
          <button
            type="button"
            disabled={deleting || pending}
            onClick={() => void handleDelete()}
            className="rounded-rasa border border-[#f1c4cb] bg-[#fbe7ea] px-4 py-2 text-sm font-medium text-burg hover:bg-[#f7d4da] disabled:opacity-60"
          >
            {deleting ? "Deleting…" : "Delete sponsor"}
          </button>
        ) : null}
      </div>

      {error ? <Notice>{error}</Notice> : null}

      <Panel title={form.name || "Sponsor details"}>
        <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
          <label className={labelClass}>
            Sponsor name
            <input
              className={fieldClass}
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              placeholder="e.g. INVIGA"
              required
            />
          </label>

          <label className={labelClass}>
            Sponsorship tier
            <select
              className={fieldClass}
              value={form.tier}
              onChange={(event) =>
                setForm({ ...form, tier: event.target.value as SponsorTier })
              }
            >
              {ALL_SPONSOR_TIERS.map((tier) => (
                <option key={tier.key} value={tier.key}>
                  {tier.label}
                </option>
              ))}
            </select>
          </label>

          {form.tier === "CUSTOM_PARTNER" ? (
            <label className={labelClass}>
              Custom partner title
              <input
                className={fieldClass}
                value={form.partnerLabel}
                onChange={(event) => setForm({ ...form, partnerLabel: event.target.value })}
                placeholder="e.g. Travel Partner, Media Partner"
                maxLength={120}
                required
              />
            </label>
          ) : null}

          <label className={labelClass}>
            Display order within tier
            <input
              type="number"
              min={0}
              className={fieldClass}
              value={form.displayOrder}
              onChange={(event) =>
                setForm({
                  ...form,
                  displayOrder: Number.parseInt(event.target.value || "0", 10) || 0,
                })
              }
            />
          </label>

          <div className="md:col-span-2">
            <ImageUploadField
              label="Sponsor logo"
              value={form.logoUrl}
              onChange={(logoUrl) => setForm({ ...form, logoUrl })}
              token={token}
              folder="sponsors"
              contain
              trimWhitespace
            />
          </div>

          <label className="md:col-span-2 flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(event) => setForm({ ...form, isActive: event.target.checked })}
              className="size-4 accent-plum"
            />
            Active (visible on the public Sponsors & Partners page)
          </label>

          <div className="md:col-span-2 flex flex-wrap items-center gap-2 pt-2">
            <button type="submit" disabled={pending || deleting} className={primaryButtonClass}>
              {pending ? "Saving…" : isEdit ? "Save changes" : "Add sponsor"}
            </button>
            <Link
              href="/admin/sponsors"
              onClick={() => {
                if (!isEdit) {
                  setForm(INITIAL_FORM);
                  setError("");
                }
              }}
              className={`${quietButtonClass} no-underline`}
            >
              Cancel
            </Link>
          </div>
        </form>
      </Panel>
    </>
  );
}
