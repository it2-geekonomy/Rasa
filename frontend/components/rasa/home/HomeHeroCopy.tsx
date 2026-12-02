"use client";

import Link from "next/link";
import { Suspense } from "react";
import { Countdown } from "@/components/rasa/Countdown";
import { RasaImage } from "@/components/rasa/RasaImage";
import { btn, btnGhost, lab } from "@/lib/rasa/ui";

/** Hero copy stays visible in HTML — no GSAP hide (Speed Index / first paint). */
export function HomeHeroCopy() {
  return (
    <div className="flex min-w-0 w-full flex-col items-start text-left">
      <p
        className={`${lab} text-[#f2c9d0] max-md:text-[0.72rem] max-md:leading-snug max-md:tracking-[0.06em]`}
      >
        8 to 10 January 2027 · Prestige Centre for Performing Arts (PCPA), Bengaluru
      </p>
      <h1 className="herologo mb-2 mt-2.5 w-full max-w-[380px] max-md:max-w-[min(62vw,240px)]">
        <span className="sr-only">RASA, Roots to Rhythm</span>
        <RasaImage
          img="logo-white"
          alt=""
          width={380}
          height={190}
          className="!h-auto !w-full"
          sizes="(max-width: 640px) 62vw, 380px"
          quality={75}
          loading="eager"
        />
      </h1>
      <p className="mt-3 max-w-none text-[0.94rem] leading-relaxed text-[#eadcee] sm:max-w-[46ch] md:text-[1.08rem]">
        An integrated celebration of music, dance, and wellness, bringing together the richness of
        Indian traditions and the diversity of Western cultures. A three-day festival united by a
        purpose to make a difference.
      </p>
      <div className="mt-5 flex w-full flex-wrap items-center gap-2.5">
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
      <div className="w-full">
        <Suspense fallback={<div className="mt-4 h-7" />}>
          <Countdown />
        </Suspense>
      </div>
    </div>
  );
}