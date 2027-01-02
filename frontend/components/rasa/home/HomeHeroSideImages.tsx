"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { fetchPublicArtists, resolveArtistImageUrl, type PublicArtist } from "@/lib/rasa/artists-api";
import { isListedOnArtistsPage } from "@/lib/rasa/standalone-profiles";

type HeroArtist = {
  id: string;
  name: string;
  img: string;
};

const MARQUEE_PX_PER_SEC = 42;

export function HomeHeroSideImages() {
  const reduced = useReducedMotion();
  const [liveArtists, setLiveArtists] = useState<PublicArtist[]>([]);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const offsetRef = useRef(0);
  const pausedRef = useRef(false);
  const draggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const lastXRef = useRef(0);
  const lastMoveTsRef = useRef(0);
  const velocityRef = useRef(0);
  const didDragRef = useRef(false);

  useEffect(() => {
    let cancel = false;
    fetchPublicArtists()
      .then((rows) => {
        if (!cancel && rows.length > 0) setLiveArtists(rows);
      })
      .catch(() => null);
    return () => {
      cancel = true;
    };
  }, []);

  const artists = useMemo<HeroArtist[]>(() => {
    return liveArtists
      .filter(isListedOnArtistsPage)
      .map((a) => {
        const img =
          resolveArtistImageUrl(a.profileImage) ?? resolveArtistImageUrl(a.photos?.[0]?.imageUrl);
        if (!img || a.slug === "agam") return null;
        return {
          id: a.slug,
          name: a.name,
          img,
        };
      })
      .filter((x): x is HeroArtist => Boolean(x));
  }, [liveArtists]);

  const items = useMemo(() => [...artists, ...artists], [artists]);

  useEffect(() => {
    if (reduced || artists.length === 0) return;
    let rafId = 0;
    let lastTs = performance.now();

    const step = (ts: number) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;

      const track = trackRef.current;
      if (track) {
        const halfWidth = track.scrollWidth / 2;
        if (halfWidth > 0) {
          if (!draggingRef.current) {
            if (Math.abs(velocityRef.current) > 2) {
              offsetRef.current += velocityRef.current * dt;
              velocityRef.current *= Math.pow(0.05, dt);
            } else {
              velocityRef.current = 0;
              if (!pausedRef.current) {
                offsetRef.current += MARQUEE_PX_PER_SEC * dt;
              }
            }
          }
          offsetRef.current = ((offsetRef.current % halfWidth) + halfWidth) % halfWidth;
          track.style.transform = `translate3d(-${offsetRef.current}px, 0, 0)`;
        }
      }
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [artists.length, reduced]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (artists.length === 0) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    draggingRef.current = true;
    dragStartXRef.current = e.clientX;
    lastXRef.current = e.clientX;
    lastMoveTsRef.current = performance.now();
    velocityRef.current = 0;
    didDragRef.current = false;
    pausedRef.current = true;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const totalDx = e.clientX - dragStartXRef.current;
    if (!didDragRef.current) {
      if (Math.abs(totalDx) <= 6) return;
      didDragRef.current = true;
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.setPointerCapture(e.pointerId);
      }
    }
    const now = performance.now();
    const dt = Math.max((now - lastMoveTsRef.current) / 1000, 0.008);
    const delta = e.clientX - lastXRef.current;
    lastXRef.current = e.clientX;
    lastMoveTsRef.current = now;

    const shift = -delta * 1.4;
    offsetRef.current += shift;
    velocityRef.current = Math.max(-1800, Math.min(1800, shift / dt));

    const track = trackRef.current;
    if (track) {
      const halfWidth = track.scrollWidth / 2;
      if (halfWidth > 0) {
        offsetRef.current = ((offsetRef.current % halfWidth) + halfWidth) % halfWidth;
        track.style.transform = `translate3d(-${offsetRef.current}px, 0, 0)`;
      }
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  if (artists.length === 0) {
    return (
      <div className="col-span-3 grid grid-cols-3 gap-3 py-2">
        {[0, 1, 2].map((slot) => (
          <div key={slot} className="aspect-square w-full animate-pulse rounded-[14px] bg-plum-d/70" />
        ))}
      </div>
    );
  }

  return (
    <div
      ref={viewportRef}
      className="col-span-3 relative overflow-x-clip select-none py-4 -my-2 cursor-grab active:cursor-grabbing touch-pan-y"
      onMouseEnter={() => {
        pausedRef.current = true;
      }}
      onMouseLeave={() => {
        draggingRef.current = false;
        pausedRef.current = false;
      }}
      onFocus={() => {
        pausedRef.current = true;
      }}
      onBlur={() => {
        pausedRef.current = false;
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onDragStart={(e) => e.preventDefault()}
      aria-label="Featured artists marquee — hover to pause, drag left or right to scroll faster"
    >
      <div ref={trackRef} className="flex will-change-transform">
        {items.map((artist, idx) => (
          <div
            key={`${artist.id}-${idx}`}
            className="relative w-1/3 shrink-0 px-1.5 transition-all duration-300 ease-out hover:z-30 sm:px-2"
          >
            <Link
              href={`/artists/${artist.id}`}
              draggable={false}
              onClick={(e) => {
                if (didDragRef.current) {
                  e.preventDefault();
                  didDragRef.current = false;
                }
              }}
              className="group block transition-transform duration-300 ease-out hover:-translate-y-2 hover:scale-[1.2]"
            >
              <div className="relative aspect-square w-full overflow-hidden rounded-[14px] bg-plum-d ring-1 ring-white/30 transition-all duration-300 group-hover:ring-2 group-hover:ring-white/85 group-hover:shadow-[0_22px_50px_rgba(0,0,0,0.55)]">
                <img
                  src={artist.img}
                  alt={artist.name}
                  draggable={false}
                  className="size-full object-cover object-[50%_22%] transition-transform duration-300 group-hover:scale-105 group-hover:brightness-110"
                />
              </div>
              <p className="mt-2 text-center font-display text-[0.72rem] font-medium leading-snug text-[#efe3f2] break-words sm:text-[0.82rem]">
                {artist.name}
              </p>
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
