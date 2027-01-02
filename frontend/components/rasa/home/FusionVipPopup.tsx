"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { duration, easeOut, sheetBackdrop, sheetPanel } from "@/lib/rasa/motion";
import { btn, btnLine } from "@/lib/rasa/ui";

const POPUP_DELAY_MS = 5000;

/** Tracks whether the VIP promo popup already opened in the current JS runtime. */
let openedThisRuntime = false;

const VIP_EVENTS = [
  "Agam Band",
  "Interactive Discussion on Mahabharata and Nritya Naada",
  "The Warrior's Path and Mahabharata: A Mirror to Humanity",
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
    const prevBody = document.body.style.overflow;
    const prevHtml = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevBody;
      document.documentElement.style.overflow = prevHtml;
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
            className="relative max-h-[92dvh] w-full max-w-[410px] overscroll-contain overflow-y-auto rounded-2xl border border-line bg-white shadow-2xl"
            onClick={(ev) => ev.stopPropagation()}
            initial={reduced ? false : "hidden"}
            animate="visible"
            exit="exit"
            variants={reduced ? undefined : sheetPanel}
            transition={{ duration: duration.base, ease: easeOut }}
          >
            <div className="space-y-2 p-3">
              <div className="block border border-line">
                <Image
                  src="/images/booking-banner-three-forces.jpg"
                  alt="Agam Band"
                  width={1024}
                  height={512}
                  sizes="410px"
                  className="h-auto w-full object-contain"
                  loading="eager"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="border border-line">
                  <Image
                    src="/images/poster-discussion.jpg"
                    alt="Interactive Discussion on Mahabharata and Nritya Naada"
                    width={640}
                    height={800}
                    sizes="200px"
                    className="h-auto w-full object-contain"
                  />
                </div>
                <div className="border border-line">
                  <Image
                    src="/images/poster-mb.jpg"
                    alt="Mahabharata: A Mirror to Humanity"
                    width={1440}
                    height={1800}
                    sizes="200px"
                    className="h-auto w-full object-contain"
                  />
                </div>
              </div>

              <div className="pt-0.5">
                <h2
                  id="fusion-vip-title"
                  className="font-display text-base font-semibold text-plum sm:text-lg"
                >
                  VIP Passes
                </h2>
                <ul className="mt-1.5 space-y-1 rounded-xl border border-line bg-tint/40 px-2.5 py-2 text-[11px] leading-snug text-plum">
                  {VIP_EVENTS.map((name) => (
                    <li key={name} className="relative pl-2.5 font-medium before:absolute before:left-0 before:top-[0.45em] before:size-1 before:rounded-full before:bg-burg">
                      {name}
                    </li>
                  ))}
                </ul>
                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={close}
                    className={`${btnLine} !min-h-9 !px-4 !py-1.5 !text-xs`}
                  >
                    Later
                  </button>
                  <Link
                    href="/booking?event=f5"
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
