"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { duration, easeOut, sheetBackdrop, sheetPanel } from "@/lib/rasa/motion";
import { btn, btnLine, lab } from "@/lib/rasa/ui";

const POPUP_DELAY_MS = 5000;

/** Tracks whether the VIP promo popup already opened in the current JS runtime. */
let openedThisRuntime = false;

const SATURDAY_VIP_LEFT = [
  "Kathak Solo — Labonee Mohanta",
  "Bharatanatyam — Khechara Academy",
  "Dance Alchemy — Lourd Vijay",
] as const;

const SATURDAY_VIP_RIGHT = [
  "Sri Nimishambha School of Dance",
  "Fusion Express (Concert Night)",
] as const;

export function FusionVipPopup() {
  const [open, setOpen] = useState(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (openedThisRuntime) return;
    const timer = window.setTimeout(() => {
      openedThisRuntime = true;
      setOpen(true);
    }, POPUP_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="fusion-vip-title"
          className="fixed inset-0 z-[75] flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs"
          initial={reduced ? false : "hidden"}
          animate="visible"
          exit="exit"
          variants={reduced ? undefined : sheetBackdrop}
          transition={{ duration: duration.fast, ease: easeOut }}
          onClick={close}
        >
          <motion.div
            className="relative max-h-[92dvh] w-full max-w-[410px] overflow-y-auto rounded-2xl border border-line bg-white shadow-2xl"
            onClick={(ev) => ev.stopPropagation()}
            initial={reduced ? false : "hidden"}
            animate="visible"
            exit="exit"
            variants={reduced ? undefined : sheetPanel}
            transition={{ duration: duration.base, ease: easeOut }}
          >
            <div className="space-y-2 p-3">
              {/* 1 Landscape: Fusion Express */}
              <Link
                href="/booking?event=s12"
                onClick={close}
                className="block border border-line"
              >
                <Image
                  src="/images/sat-vip-fusion-express.jpg"
                  alt="Fusion Express"
                  width={1024}
                  height={512}
                  className="h-auto w-full object-contain"
                  priority
                />
              </Link>

              {/* 2 Portraits side-by-side */}
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/booking?event=s8"
                  onClick={close}
                  className="block border border-line"
                >
                  <Image
                    src="/images/sat-vip-kathak-bharatanatyam.jpg"
                    alt="Kathak Solo and Bharatanatyam by Khechara Academy"
                    width={500}
                    height={750}
                    className="h-auto w-full object-contain"
                  />
                </Link>
                <Link
                  href="/booking?event=s14"
                  onClick={close}
                  className="block border border-line"
                >
                  <Image
                    src="/images/sat-vip-dance-alchemy-nimishambha.jpg"
                    alt="Dance Alchemy and Sri Nimishambha School of Dance"
                    width={500}
                    height={750}
                    className="h-auto w-full object-contain"
                  />
                </Link>
              </div>

              {/* Title + Date + 5 Events (3 left, 2 right) */}
              <div className="pt-0.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2
                    id="fusion-vip-title"
                    className="font-display text-base font-semibold text-plum sm:text-lg"
                  >
                    Saturday VIP Pass
                  </h2>
                  <span className={`${lab} text-[0.68rem] text-burg`}>
                    Sat, 9 Jan 2027 · Auditorium
                  </span>
                </div>
                <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 rounded-xl border border-line bg-tint/40 px-2.5 py-2 text-[11px] leading-snug text-plum">
                  <ul className="space-y-1">
                    {SATURDAY_VIP_LEFT.map((name) => (
                      <li key={name} className="relative pl-2.5 font-medium before:absolute before:left-0 before:top-[0.45em] before:size-1 before:rounded-full before:bg-burg">
                        {name}
                      </li>
                    ))}
                  </ul>
                  <ul className="space-y-1">
                    {SATURDAY_VIP_RIGHT.map((name) => (
                      <li key={name} className="relative pl-2.5 font-medium before:absolute before:left-0 before:top-[0.45em] before:size-1 before:rounded-full before:bg-burg">
                        {name}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={close}
                    className={`${btnLine} !min-h-9 !px-4 !py-1.5 !text-xs`}
                  >
                    Later
                  </button>
                  <Link
                    href="/booking?event=s12"
                    onClick={close}
                    className={`${btn} !min-h-9 !px-4 !py-1.5 !text-xs flex-1`}
                  >
                    Select seats →
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
