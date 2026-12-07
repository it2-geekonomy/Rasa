"use client";

import { useEffect, useMemo, useState } from "react";
import {
  fetchPublicSponsors,
  resolveSponsorLogoUrl,
  SPONSOR_TIERS,
  type PublicSponsor,
  type SponsorTier,
} from "@/lib/rasa/sponsors-api";

const TIER_SCALE: Record<
  SponsorTier,
  {
    boxClass: string;
    logoClass: string;
    gridClass: (count: number) => string;
  }
> = {
  TITLE_SPONSOR: {
    boxClass: "h-36 sm:h-44",
    logoClass: "max-h-[124px] max-w-[320px] max-sm:max-h-[96px] max-sm:max-w-[250px]",
    gridClass: (count) => (count > 1 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"),
  },
  RASA_PARTNER: {
    boxClass: "h-32 sm:h-40",
    logoClass: "max-h-[112px] max-w-[280px] max-sm:max-h-[90px] max-sm:max-w-[225px]",
    gridClass: () => "grid-cols-1 sm:grid-cols-2",
  },
  ROOTS_PARTNER: {
    boxClass: "h-32 sm:h-40",
    logoClass: "max-h-[108px] max-w-[250px] max-sm:max-h-[88px] max-sm:max-w-[210px]",
    gridClass: () => "grid-cols-1 sm:grid-cols-2",
  },
  RHYTHM_PARTNER: {
    boxClass: "h-28 sm:h-32",
    logoClass: "max-h-[68px] max-w-[185px] max-sm:max-h-[56px] max-sm:max-w-[155px]",
    gridClass: (count) =>
      count >= 3 ? "grid-cols-1 sm:grid-cols-2 md:grid-cols-3" : "grid-cols-1 sm:grid-cols-2",
  },
  RAAGA_PARTNER: {
    boxClass: "h-24 sm:h-28",
    logoClass: "max-h-[56px] max-w-[148px] max-sm:max-h-[48px] max-sm:max-w-[130px]",
    gridClass: (count) =>
      count >= 3
        ? "grid-cols-2 sm:grid-cols-3 md:grid-cols-4"
        : "grid-cols-1 sm:grid-cols-2",
  },
  INDIVIDUALS: {
    boxClass: "h-20 sm:h-24",
    logoClass: "max-h-[46px] max-w-[125px] max-sm:max-h-[40px] max-sm:max-w-[110px]",
    gridClass: () => "grid-cols-2 sm:grid-cols-3 md:grid-cols-4",
  },
};

export function SponsorsShowcase() {
  const [sponsors, setSponsors] = useState<PublicSponsor[] | null>(null);

  useEffect(() => {
    let cancel = false;
    fetchPublicSponsors()
      .then((rows) => {
        if (!cancel) setSponsors(rows);
      })
      .catch(() => {
        if (!cancel) setSponsors([]);
      });
    return () => {
      cancel = true;
    };
  }, []);

  const grouped = useMemo(() => {
    if (!sponsors) return [];
    return SPONSOR_TIERS.map((tier) => ({
      ...tier,
      sponsors: sponsors.filter((s) => s.tier === tier.key),
    })).filter((group) => group.sponsors.length > 0);
  }, [sponsors]);

  if (sponsors === null) {
    return (
      <div className="rounded-rasa border border-line bg-white p-6 text-sm text-muted">
        Loading sponsors…
      </div>
    );
  }

  if (grouped.length === 0) {
    return (
      <div className="rounded-rasa border border-line bg-white p-6 text-sm text-muted">
        Sponsors will be announced soon.
      </div>
    );
  }

  return (
    <div className="divide-y divide-line overflow-hidden rounded-rasa border border-line bg-white">
      {grouped.map((group) => {
        const scale = TIER_SCALE[group.key];
        return (
          <div key={group.key} className="p-6 sm:p-8">
            <div className="mb-5 flex items-center gap-2.5">
              <span
                className="inline-block size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: group.accent }}
                aria-hidden="true"
              />
              <h3 className="font-lab text-[0.95rem] font-semibold uppercase tracking-[0.09em] text-plum">
                {group.label}
              </h3>
            </div>

            <div className={`grid items-center gap-6 sm:gap-10 ${scale.gridClass(group.sponsors.length)}`}>
              {group.sponsors.map((sponsor) => {
                const src = resolveSponsorLogoUrl(sponsor.logoUrl);
                if (!src) return null;
                return (
                  <div
                    key={sponsor.id}
                    className={`flex w-full items-center justify-center px-2 ${scale.boxClass}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt={`${sponsor.name} — ${group.label}`}
                      loading="lazy"
                      className={`block h-auto w-auto object-contain ${scale.logoClass}`}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
