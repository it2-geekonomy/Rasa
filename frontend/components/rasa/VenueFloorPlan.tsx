"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { duration, easeOut } from "@/lib/rasa/motion";

const FLOOR_PLAN_SRC = "/venue/PCPA Floor Plan.jpg";
const FLOOR_PLAN_ALT =
  "RASA at PCPA Bengaluru 3D floor plan showing Terrace (Amphitheatre, Stage, Lift Lobby), Ground Floor (Stalls, Stairs, Welcome Area, Help Desk, Auditorium, Stage, Backstage), and Lower Ground (Banquet Hall, Kitchen, Rehearsal Room)";

export function VenueFloorPlan() {
  const [open, setOpen] = useState(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const prevBody = document.body.style.overflow;
    const prevHtml = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevBody;
      document.documentElement.style.overflow = prevHtml;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <div className="mt-2.5 flex justify-center">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group cursor-zoom-in overflow-hidden rounded-rasa transition hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-burg"
          aria-label="View venue floor plan in full screen"
        >
          <Image
            src={FLOOR_PLAN_SRC}
            alt={FLOOR_PLAN_ALT}
            width={1024}
            height={1024}
            className="h-auto w-full max-w-[540px] rounded-rasa transition-transform duration-300 group-hover:scale-[1.015]"
          />
        </button>
      </div>

      <AnimatePresence>
        {open ? (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="PCPA Bengaluru venue floor plan"
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduced ? undefined : { opacity: 0 }}
            transition={{ duration: duration.fast, ease: easeOut }}
            className="fixed inset-0 z-[70] flex items-center justify-center overscroll-contain bg-black/85 p-4 backdrop-blur-xs"
            onClick={() => setOpen(false)}
          >
            <motion.div
              initial={reduced ? false : { scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={reduced ? undefined : { scale: 0.96, opacity: 0 }}
              transition={{ duration: duration.fast, ease: easeOut }}
              className="flex max-h-[92dvh] max-w-[94vw] flex-col items-center gap-3"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="self-end rounded-full bg-white/95 px-3.5 py-1.5 text-sm font-bold text-plum shadow-lg hover:bg-white"
              >
                ✕ Close
              </button>
              <Image
                src={FLOOR_PLAN_SRC}
                alt={FLOOR_PLAN_ALT}
                width={1024}
                height={1024}
                sizes="92vw"
                className="max-h-[82dvh] w-auto max-w-[92vw] rounded-rasa object-contain shadow-2xl"
              />
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
