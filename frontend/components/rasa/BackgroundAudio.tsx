"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { duration, easeOut } from "@/lib/rasa/motion";
import { useBookingCart } from "@/contexts/booking-cart-context";

const AUDIO_SRC = "/bg%20audio/rasa-roots-theme-1_Lur3BLkc.wav";
const STORAGE_KEY = "rasa.bg-audio";
const TARGET_VOLUME = 0.22;

function subscribeStorage(cb: () => void) {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
}

function getMutedSnapshot() {
  return window.localStorage.getItem(STORAGE_KEY) === "muted";
}

function getMutedServerSnapshot() {
  return false;
}

const BAR_SPECS = [
  { rest: 0.42, peaks: [0.35, 0.95, 0.5, 0.85, 0.35], duration: 0.95, delay: 0 },
  { rest: 0.72, peaks: [0.55, 1, 0.4, 0.9, 0.55], duration: 0.8, delay: 0.14 },
  { rest: 0.52, peaks: [0.85, 0.38, 1, 0.45, 0.85], duration: 1.05, delay: 0.08 },
  { rest: 0.82, peaks: [0.45, 0.88, 0.55, 1, 0.45], duration: 0.88, delay: 0.22 },
  { rest: 0.48, peaks: [0.7, 0.4, 0.9, 0.5, 0.7], duration: 0.98, delay: 0.12 },
] as const;

export function BackgroundAudio() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fadeTimerRef = useRef<number | null>(null);
  const reduced = useReducedMotion();
  const storedMuted = useSyncExternalStore(subscribeStorage, getMutedSnapshot, getMutedServerSnapshot);
  const [localMuted, setLocalMuted] = useState<boolean | null>(null);
  const muted = localMuted ?? storedMuted;
  const [playing, setPlaying] = useState(false);
  const [promptOpen, setPromptOpen] = useState(false);
  const { seatCount } = useBookingCart();
  const hasFloatingCart = seatCount > 0;

  const clearFade = useCallback(() => {
    if (fadeTimerRef.current !== null) {
      window.clearInterval(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
  }, []);

  const fadeInToTarget = useCallback(
    (audio: HTMLAudioElement) => {
      clearFade();
      audio.volume = 0;
      const step = TARGET_VOLUME / 16;
      fadeTimerRef.current = window.setInterval(() => {
        const next = Math.min(TARGET_VOLUME, audio.volume + step);
        audio.volume = next;
        if (next >= TARGET_VOLUME) clearFade();
      }, 75);
    },
    [clearFade],
  );

  const startPlayback = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return Promise.resolve(false);
    audio.muted = false;
    audio.volume = 0;
    const playPromise = audio.play();
    if (!playPromise) {
      fadeInToTarget(audio);
      return Promise.resolve(true);
    }
    return playPromise
      .then(() => {
        fadeInToTarget(audio);
        return true;
      })
      .catch(() => {
        // Pre-buffer silently while muted so unmuting on first tap is instantaneous.
        audio.muted = true;
        void audio.play().catch(() => null);
        return false;
      });
  }, [fadeInToTarget]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.loop = true;
    audio.preload = "auto";

    if (muted) {
      audio.pause();
      return;
    }

    let cleanedUp = false;
    let listening = false;
    const gestureEvents = ["touchstart", "touchend", "pointerdown", "click", "keydown"] as const;

    const removeGestureListeners = () => {
      if (!listening) return;
      listening = false;
      for (const ev of gestureEvents) {
        document.removeEventListener(ev, onFirstGesture, true);
      }
    };

    const onFirstGesture = () => {
      if (cleanedUp) return;
      void startPlayback().then((ok) => {
        if (ok) {
          setPromptOpen(false);
          removeGestureListeners();
        }
      });
    };

    void startPlayback().then((ok) => {
      if (!ok && !cleanedUp) {
        setPromptOpen(true);
        listening = true;
        for (const ev of gestureEvents) {
          document.addEventListener(ev, onFirstGesture, { capture: true, passive: true });
        }
      }
    });

    return () => {
      cleanedUp = true;
      clearFade();
      removeGestureListeners();
    };
  }, [muted, startPlayback, clearFade]);

  function toggleMute() {
    const nextMuted = !muted;
    setLocalMuted(nextMuted);
    setPromptOpen(false);
    window.localStorage.setItem(STORAGE_KEY, nextMuted ? "muted" : "on");
    const audio = audioRef.current;
    if (!audio) return;
    if (nextMuted) {
      clearFade();
      audio.pause();
    } else {
      void startPlayback();
    }
  }

  function acceptSound() {
    setLocalMuted(false);
    setPromptOpen(false);
    window.localStorage.setItem(STORAGE_KEY, "on");
    void startPlayback();
  }

  function declineSound() {
    setLocalMuted(true);
    setPromptOpen(false);
    window.localStorage.setItem(STORAGE_KEY, "muted");
    clearFade();
    audioRef.current?.pause();
  }

  return (
    <>
      <audio
        ref={audioRef}
        src={AUDIO_SRC}
        autoPlay
        loop
        playsInline
        preload="auto"
        onPlay={() => {
          if (!audioRef.current?.muted) setPlaying(true);
        }}
        onVolumeChange={() => {
          const a = audioRef.current;
          if (a) setPlaying(!a.paused && !a.muted);
        }}
        onPause={() => setPlaying(false)}
        aria-hidden
      />
      <div
        className={`pointer-events-none sticky bottom-4 z-45 flex flex-col items-end gap-2.5 px-4 pb-3 max-lg:px-3 ${
          hasFloatingCart
            ? "max-lg:bottom-[calc(134px+env(safe-area-inset-bottom))]"
            : "max-lg:bottom-[calc(72px+env(safe-area-inset-bottom))]"
        }`}
      >
        <AnimatePresence>
          {promptOpen && !muted && !playing ? (
            <motion.div
              key="audio-prompt"
              role="dialog"
              aria-label="Festival background music"
              initial={reduced ? false : { opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduced ? undefined : { opacity: 0, y: 10, scale: 0.96 }}
              transition={{ duration: duration.fast, ease: easeOut }}
              className="pointer-events-auto w-[min(calc(100vw-2rem),21rem)] rounded-2xl border border-plum/15 bg-white p-4 shadow-[0_12px_32px_rgba(36,20,38,0.18)]"
            >
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-tint2 text-burg" aria-hidden>
                  <svg viewBox="0 0 24 24" className="size-4.5 fill-none stroke-current stroke-2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 18V5l12-2v13" />
                    <circle cx="6" cy="18" r="3" />
                    <circle cx="18" cy="16" r="3" />
                  </svg>
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-base font-semibold leading-snug text-plum">
                    Experience RASA with music
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted">
                    Tap play to listen to our festival melody while you explore.
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={acceptSound}
                      className="inline-flex min-h-9 items-center justify-center rounded-full bg-burg px-4 py-1.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-burg-d"
                    >
                      Play music
                    </button>
                    <button
                      type="button"
                      onClick={declineSound}
                      className="inline-flex min-h-9 items-center justify-center rounded-full border border-line bg-white px-3.5 py-1.5 text-xs font-semibold text-muted transition-colors hover:bg-tint hover:text-plum"
                    >
                      Mute
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
        <button
          type="button"
          onClick={toggleMute}
          aria-pressed={muted}
          aria-label={muted ? "Unmute background music" : "Mute background music"}
          title={muted ? "Unmute background music" : "Mute background music"}
          className={`pointer-events-auto group relative inline-flex size-11 items-center justify-center rounded-full border shadow-[0_6px_20px_rgba(36,20,38,0.16)] backdrop-blur-md transition-transform active:scale-95 ${
            muted
              ? "border-line bg-white/95 text-muted/70 hover:border-plum/30 hover:text-plum"
              : "border-plum/20 bg-white/95 text-plum ring-2 ring-plum/10 hover:ring-plum/25"
          }`}
        >
          <span className="relative flex h-4 items-center justify-center gap-[3px]" aria-hidden>
            {BAR_SPECS.map((bar, idx) => {
              const active = !muted && playing && !reduced;
              return (
                <motion.span
                  key={idx}
                  className={`w-[2.5px] origin-center rounded-full transition-colors ${
                    muted
                      ? "bg-muted/45"
                      : playing
                        ? "bg-gradient-to-t from-plum to-burg"
                        : "bg-plum/75"
                  }`}
                  style={{ height: "16px" }}
                  initial={false}
                  animate={
                    muted
                      ? { scaleY: 0.22 }
                      : active
                        ? { scaleY: [...bar.peaks] }
                        : { scaleY: bar.rest }
                  }
                  transition={
                    active
                      ? {
                          duration: bar.duration,
                          repeat: Infinity,
                          ease: "easeInOut",
                          delay: bar.delay,
                        }
                      : { duration: 0.25, ease: "easeOut" }
                  }
                />
              );
            })}
            {muted ? (
              <span className="pointer-events-none absolute inset-x-[-2px] top-1/2 h-[1.75px] -translate-y-1/2 -rotate-45 rounded-full bg-burg/80" />
            ) : null}
          </span>
        </button>
      </div>
    </>
  );
}
