"use client";

import Link from "next/link";
import { Suspense, useEffect, useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { useReducedMotion } from "framer-motion";
import { Countdown } from "@/components/rasa/Countdown";
import { RasaImage } from "@/components/rasa/RasaImage";
import { EASE_GLIDE, EASE_POP, EASE_SNAP } from "@/lib/rasa/gsap-presets";
import { btn, btnGhost, lab } from "@/lib/rasa/ui";

export function HomeHero() {
  const sectionRef = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();

  useLayoutEffect(() => {
    const root = sectionRef.current;
    if (!root || reduced) return;

    gsap.set("[data-hero-line]", { autoAlpha: 0, y: 18 });
    gsap.set("[data-hero-logo]", {
      autoAlpha: 0,
      scale: 0.88,
      y: 12,
      clipPath: "inset(100% 0 0 0)",
    });
    gsap.set("[data-hero-img]:not([data-hero-lcp])", { autoAlpha: 0, y: 22, scale: 0.96 });
  }, [reduced]);

  useEffect(() => {
    const root = sectionRef.current;
    if (!root || reduced) return;

    const ctx = gsap.context(() => {
      const lines = gsap.utils.toArray<HTMLElement>("[data-hero-line]", root);
      const [firstLine, ...restLines] = lines;
      const imgs = gsap.utils.toArray<HTMLElement>("[data-hero-img]:not([data-hero-lcp])", root);

      const tl = gsap.timeline();

      if (firstLine) {
        tl.to(firstLine, {
          autoAlpha: 1,
          y: 0,
          duration: 0.4,
          ease: EASE_SNAP,
        });
      }

      tl.to(
        "[data-hero-logo]",
        {
          autoAlpha: 1,
          scale: 1,
          y: 0,
          clipPath: "inset(0% 0 0 0)",
          duration: 0.78,
          ease: EASE_POP,
          onComplete: () => {
            gsap.set("[data-hero-logo]", { clearProps: "clipPath,transform" });
          },
        },
        firstLine ? "-=0.08" : 0,
      );

      if (restLines.length) {
        tl.to(
          restLines,
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.48,
            stagger: 0.055,
            ease: EASE_GLIDE,
          },
          "-=0.4",
        );
      }

      if (imgs.length) {
        tl.to(
          imgs,
          {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            duration: 0.58,
            stagger: 0.07,
            ease: EASE_SNAP,
            clearProps: "transform",
          },
          "-=0.35",
        );
      }
    }, root);

    return () => ctx.revert();
  }, [reduced]);

  return (
    <section ref={sectionRef} className="overflow-hidden bg-plum text-white">
      <div className="mx-auto grid max-w-[1240px] grid-cols-1 items-center gap-6 px-4 py-7 sm:grid-cols-[1.05fr_0.95fr] sm:gap-6 sm:px-5 sm:py-9 md:gap-9 md:px-6 md:py-12">
        <div className="flex min-w-0 w-full flex-col items-start text-left">
          <p
            className={`${lab} text-[#f2c9d0] max-md:text-[0.72rem] max-md:leading-snug max-md:tracking-[0.06em]`}
            data-hero-line
          >
            8 to 10 January 2027 · Prestige Centre for Performing Arts (PCPA), Bengaluru
          </p>
          <h1
            className="herologo mb-2 mt-2.5 w-full max-w-[380px] max-md:max-w-[min(62vw,240px)]"
            data-hero-logo
          >
            <RasaImage
              img="logo-white"
              alt="RASA, Roots to Rhythm"
              width={280}
              height={140}
              className="!h-auto !w-full"
              sizes="(max-width: 640px) 62vw, 280px"
            />
          </h1>
          <p
            className="mt-3 max-w-none text-[0.94rem] leading-relaxed text-[#eadcee] sm:max-w-[46ch] md:text-[1.08rem]"
            data-hero-line
          >
            An integrated celebration of music, dance, and wellness, bringing together the richness
            of Indian traditions and the diversity of Western cultures. A three-day festival united
            by a purpose to make a difference.
          </p>
          <div
            className="mt-5 flex w-full flex-wrap items-center gap-2.5"
            data-hero-line
          >
            <Link href="/booking" className={`${btn} justify-center whitespace-nowrap text-center`}>
              Book tickets
            </Link>
            <Link
              href="/events"
              className={`${btnGhost} justify-center whitespace-nowrap border-white text-center text-white`}
            >
              See the programme
            </Link>
          </div>
          <div className="w-full" data-hero-line>
            <Suspense fallback={<div className="mt-4 h-7" />}>
              <Countdown />
            </Suspense>
          </div>
        </div>
        <div className="min-w-0 w-full">
          <div className="grid grid-cols-2 gap-2.5">
            <div data-hero-lcp className="col-span-2 overflow-hidden rounded-[14px]">
              <RasaImage
                img="agam-hero"
                alt="Agam Band"
                className="!aspect-[16/9] !rounded-[14px] sm:!aspect-[3/2]"
                width={800}
                height={534}
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 600px"
                priority
              />
            </div>
            <div data-hero-img className="overflow-hidden rounded-[14px]">
              <RasaImage
                img="lab-pink"
                alt="Labonee Mohanta in a Kathak spin, pink costume"
                className="!aspect-[4/3] !rounded-[14px] sm:!aspect-square"
                style={{ objectPosition: "50% 25%" }}
                width={360}
                height={360}
                sizes="(max-width: 640px) 45vw, (max-width: 1024px) 25vw, 300px"
              />
            </div>
            <div data-hero-img className="overflow-hidden rounded-[14px]">
              <RasaImage
                img="banjo-live"
                alt="Banjo Rancho playing drums on stage"
                className="!aspect-[4/3] !rounded-[14px] sm:!aspect-square"
                width={360}
                height={270}
                sizes="(max-width: 640px) 45vw, (max-width: 1024px) 25vw, 300px"
              />
            </div>
          </div>
          <p className="mt-2 text-[0.8rem] text-[#d9bfe0]">
            Agam Band, Labonee Mohanta and Banjo Rancho.
          </p>
        </div>
      </div>
    </section>
  );
}