"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { easeOut } from "@/lib/rasa/motion";
import { RasaImage } from "./RasaImage";
import { MAIN_LINKS, SUB_NAV, groupForPath, subSlug } from "@/lib/rasa/nav";

export function SiteHeader() {
  const logoRef = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const pathname = usePathname();
  const [openForPath, setOpenForPath] = useState<string | null>(null);
  const menuOpen = openForPath === pathname;

  const skipLogoEntrance = pathname === "/" || pathname === "/team" || pathname.startsWith("/team/");

  useEffect(() => {
    const el = logoRef.current;
    if (!el || reduced || skipLogoEntrance) return;
    gsap.fromTo(
      el,
      { opacity: 0, x: -6, scale: 0.96 },
      { opacity: 1, x: 0, scale: 1, duration: 0.45, ease: "power2.out", delay: 0.08 },
    );
  }, [pathname, reduced, skipLogoEntrance]);

  useEffect(() => {
    if (!menuOpen) return;
    const prevBody = document.body.style.overflow;
    const prevHtml = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevBody;
      document.documentElement.style.overflow = prevHtml;
    };
  }, [menuOpen]);
  const group = groupForPath(pathname);
  const headerGroup = group === "artists" ? "festival" : group;
  const sub = subSlug(pathname);
  const subs = SUB_NAV[headerGroup];

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-white shadow-[0_1px_12px_rgba(36,20,38,0.04)]">
      <div className="relative z-50 mx-auto flex min-h-14 max-w-[1240px] items-center gap-3 bg-white px-4 max-md:min-h-[3.25rem] md:min-h-16 md:gap-5 md:px-6">
        <Link href="/" className="flex shrink-0 items-center text-plum no-underline" aria-label="RASA home">
          <span ref={logoRef} className="inline-block">
            <RasaImage
              img="logo-color"
              alt="RASA, Roots to Rhythm"
              width={120}
              height={60}
              sizes="120px"
              quality={75}
              className="!h-10 !w-auto md:!h-[52px]"
              priority={pathname !== "/"}
              loading={pathname === "/" ? "eager" : undefined}
            />
          </span>
        </Link>
        <nav className="ml-auto hidden items-center gap-0.5 lg:flex" aria-label="Main">
          {MAIN_LINKS.map((item) => {
            const active = item.group === headerGroup;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex min-h-11 items-center whitespace-nowrap rounded-full px-3 py-2 text-[0.9rem] no-underline transition-colors xl:px-3.5 xl:py-2.5 xl:text-[0.97rem] ${
                  active ? "bg-tint2/90 font-bold text-plum ring-1 ring-plum/10" : "font-medium text-ink hover:bg-tint/70 hover:text-plum"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <Link href="/booking" className={`${btnBook} ml-2 hidden lg:inline-flex`}>
            Book tickets
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:hidden">
          {!menuOpen ? (
            <Link href="/booking" className={btnBook}>
              Tickets
            </Link>
          ) : null}
          <button
            type="button"
            className="inline-flex size-10 items-center justify-center rounded-full border border-line bg-white text-plum hover:bg-tint"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setOpenForPath((p) => (p === pathname ? null : pathname))}
          >
            {menuOpen ? (
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            )}
          </button>
        </div>
      </div>
      <AnimatePresence>
        {menuOpen ? (
          <motion.nav
            key="mobile-nav"
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.25, ease: "easeOut" } }}
            exit={reduced ? undefined : { opacity: 0, transition: { duration: 0.28, ease: "easeInOut" } }}
            className="fixed inset-0 z-[60] flex flex-col justify-between overflow-y-auto overscroll-contain bg-white px-5 pb-6 lg:hidden"
            aria-label="Mobile menu"
          >
            <div className="mx-auto flex min-h-[3.25rem] w-full max-w-[1240px] shrink-0 items-center justify-between border-b border-line/70 py-2 md:min-h-16">
              <Link
                href="/"
                onClick={() => setOpenForPath(null)}
                className="flex shrink-0 items-center text-plum no-underline"
                aria-label="RASA home"
              >
                <RasaImage
                  img="logo-color"
                  alt="RASA, Roots to Rhythm"
                  width={128}
                  height={64}
                  sizes="120px"
                  quality={75}
                  className="!h-10 !w-auto md:!h-[52px]"
                />
              </Link>
              <button
                type="button"
                className="inline-flex size-10 items-center justify-center rounded-full border border-line bg-white text-plum hover:bg-tint"
                aria-label="Close menu"
                onClick={() => setOpenForPath(null)}
              >
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            <motion.div
              initial={reduced ? false : "hidden"}
              animate="visible"
              variants={{
                hidden: {},
                visible: { transition: { staggerChildren: 0.045, delayChildren: 0.08 } },
              }}
              className="mx-auto my-auto w-full max-w-md min-w-0 divide-y divide-line/60"
            >
              {MAIN_LINKS.map((item, idx) => {
                const active = item.group === headerGroup;
                const num = String(idx + 1).padStart(2, "0");
                return (
                  <motion.div
                    key={item.href}
                    variants={
                      reduced
                        ? undefined
                        : {
                            hidden: { opacity: 0, y: 14 },
                            visible: { opacity: 1, y: 0, transition: { duration: 0.34, ease: easeOut } },
                          }
                    }
                    whileTap={reduced ? undefined : { scale: 0.985 }}
                  >
                    <Link
                      href={item.href}
                      onClick={() => setOpenForPath(null)}
                      className={`group flex min-w-0 items-center justify-between gap-3 py-3 no-underline transition-colors ${
                        active ? "text-plum" : "text-ink/85 hover:text-plum"
                      }`}
                    >
                      <span className="flex min-w-0 items-baseline gap-3">
                        <span
                          className={`shrink-0 font-lab text-[0.7rem] font-semibold tracking-widest ${
                            active ? "text-burg" : "text-muted/60 group-hover:text-plum/70"
                          }`}
                        >
                          {num}
                        </span>
                        <span
                          className={`truncate font-display text-[1.25rem] leading-tight tracking-tight sm:text-[1.55rem] ${
                            active ? "font-bold text-plum" : "font-medium"
                          }`}
                        >
                          {item.label}
                        </span>
                      </span>
                      {active ? (
                        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-tint2 px-2.5 py-0.5 font-lab text-[0.68rem] font-semibold uppercase tracking-wider text-burg">
                          <span className="size-1.5 rounded-full bg-burg" aria-hidden />
                          Active
                        </span>
                      ) : (
                        <svg
                          viewBox="0 0 20 20"
                          className="size-4 shrink-0 text-muted/70 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-plum"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden
                        >
                          <path d="M7.5 5l5 5-5 5" />
                        </svg>
                      )}
                    </Link>
                  </motion.div>
                );
              })}
            </motion.div>

            <motion.div
              initial={reduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.34, ease: easeOut, delay: reduced ? 0 : 0.24 }}
              className="mx-auto mt-6 flex w-full max-w-md flex-col items-center border-t border-line/70 pt-5 text-center"
            >
              <Link
                href="/booking"
                onClick={() => setOpenForPath(null)}
                className="inline-flex min-h-12 w-full max-w-[280px] items-center justify-center gap-2 rounded-full bg-gradient-to-r from-burg to-[#7c1422] px-8 py-3 text-base font-bold text-white no-underline shadow-md shadow-burg/25 transition-transform active:scale-[0.98]"
              >
                <span>Book tickets</span>
                <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M4 10h12M11 5l5 5-5 5" />
                </svg>
              </Link>
              <p className="mt-3 text-sm tracking-wide text-muted">
                8–10 Jan 2027 · Prestige Centre for Performing Arts, Bengaluru
              </p>
            </motion.div>
          </motion.nav>
        ) : null}
      </AnimatePresence>
      {subs ? (
        <div className="border-t border-line/70 bg-gradient-to-b from-tint/85 to-white/70">
          {/* Desktop: spring-animated editorial tab bar */}
          <div className="mx-auto hidden max-w-[1240px] gap-1 px-6 lg:flex" role="navigation" aria-label="Section">
            {subs.map(([slug, label]) => {
              const href = slug === "events" ? "/events" : `/${slug}`;
              const on = sub === slug || (slug === "events" && pathname.startsWith("/events"));
              return (
                <Link
                  key={slug}
                  href={href}
                  className={`relative flex min-h-[46px] items-center gap-2 whitespace-nowrap px-4 py-3 text-[0.92rem] no-underline transition-colors ${
                    on ? "font-bold text-plum" : "font-medium text-muted hover:text-plum"
                  }`}
                >
                  <SubNavIcon slug={slug} className={`size-4 ${on ? "text-burg" : "text-muted/75"}`} />
                  <span>{label}</span>
                  {on ? (
                    <span className="absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-gradient-to-r from-burg to-plum" />
                  ) : null}
                </Link>
              );
            })}
          </div>

          {/* Mobile / Tablet (<lg): balanced 3+2 grid on phones, single row on sm+, no truncation */}
          <div className="bg-tint/85 px-2.5 py-1.5 lg:hidden" role="navigation" aria-label="Section">
            <div
              className={
                subs.length === 5
                  ? "grid grid-cols-6 gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:justify-center"
                  : "grid gap-1.5"
              }
              style={
                subs.length === 5
                  ? undefined
                  : { gridTemplateColumns: `repeat(${subs.length}, minmax(0, 1fr))` }
              }
            >
              {subs.map(([slug, label], idx) => {
                const href = slug === "events" ? "/events" : `/${slug}`;
                const on = sub === slug || (slug === "events" && pathname.startsWith("/events"));
                const isFive = subs.length === 5;
                const spanCls = isFive ? (idx < 3 ? "col-span-2" : "col-span-3") : "";
                return (
                  <Link
                    key={slug}
                    href={href}
                    className={`relative flex items-center justify-center rounded-xl text-center no-underline transition-colors ${spanCls} ${
                      isFive
                        ? "min-h-8 gap-1.5 px-2 py-1 sm:px-3 sm:py-1.5"
                        : "min-h-10 gap-2 px-3 py-2"
                    } ${on ? "text-white" : "text-ink hover:text-plum"}`}
                  >
                    {on ? (
                      <span className="absolute inset-0 rounded-xl bg-plum shadow-sm shadow-plum/25" />
                    ) : (
                      <span className="absolute inset-0 rounded-xl border border-line bg-white" />
                    )}
                    <SubNavIcon
                      slug={slug}
                      className={`relative z-10 shrink-0 ${
                        isFive ? "size-3.5" : "size-[18px]"
                      } ${on ? "text-white" : "text-plum"}`}
                    />
                    <span
                      className={`relative z-10 whitespace-nowrap leading-tight ${
                        isFive ? "text-[0.75rem] sm:text-[0.8rem]" : "text-[0.84rem]"
                      } ${on ? "font-bold text-white" : "font-semibold text-ink"}`}
                    >
                      {label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}

function SubNavIcon({ slug, className }: { slug: string; className?: string }) {
  switch (slug) {
    case "events":
      return (
        <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <rect x="3" y="4" width="14" height="13" rx="2.5" />
          <path d="M7 2.5v3M13 2.5v3M3 8.5h14" />
        </svg>
      );
    case "workshops":
      return (
        <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M10 2.5l1.9 4.3 4.6.5-3.4 3.1.9 4.6L10 12.7 6 15l.9-4.6-3.4-3.1 4.6-.5L10 2.5z" />
        </svg>
      );
    case "artists":
      return (
        <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <circle cx="10" cy="6.5" r="3" />
          <path d="M4.5 16.5c.8-3 2.9-4.5 5.5-4.5s4.7 1.5 5.5 4.5" />
        </svg>
      );
    case "exhibitions":
      return (
        <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <rect x="3" y="3.5" width="14" height="13" rx="2" />
          <circle cx="7.5" cy="8" r="1.3" />
          <path d="M4.5 14l3.5-3.5 2.5 2.5 2.2-2.2 2.8 3.2" />
        </svg>
      );
    case "stalls":
      return (
        <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M4.5 7.5h11l-1 9H5.5l-1-9z" />
          <path d="M7.5 7.5V6a2.5 2.5 0 015 0v1.5" />
        </svg>
      );
    case "booking":
      return (
        <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M3 7a1.5 1.5 0 011.5-1.5h11A1.5 1.5 0 0117 7v1.8a1.5 1.5 0 000 2.4V13a1.5 1.5 0 01-1.5 1.5h-11A1.5 1.5 0 013 13v-1.8a1.5 1.5 0 000-2.4V7z" />
          <path d="M12.5 5.5v9" strokeDasharray="2 2" />
        </svg>
      );
    case "faq":
      return (
        <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <circle cx="10" cy="10" r="7" />
          <path d="M8.2 8a2 2 0 013.8.7c0 1.3-2 1.7-2 2.8M10 14.2h.01" />
        </svg>
      );
    case "about":
      return (
        <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <circle cx="10" cy="10" r="7" />
          <path d="M10 9v4.5M10 6.5h.01" />
        </svg>
      );
    case "team":
      return (
        <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <circle cx="7.5" cy="7" r="2.5" />
          <path d="M3 16c.6-2.5 2.2-3.8 4.5-3.8s3.9 1.3 4.5 3.8" />
          <circle cx="13.5" cy="8" r="2" />
          <path d="M13.5 12.2c1.7 0 3 .9 3.5 2.8" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <circle cx="10" cy="10" r="6.5" />
          <path d="M10 7v3.5l2.5 1.5" />
        </svg>
      );
  }
}

const btnBook =
  "inline-flex min-h-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-burg to-[#7c1422] px-4 py-1.5 text-sm font-bold text-white no-underline shadow-sm shadow-burg/25 transition-all hover:shadow-md hover:shadow-burg/30 lg:min-h-[44px] lg:px-6 lg:py-2.5 lg:text-[0.95rem]";