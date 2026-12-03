import { HomeHeroCopy } from "@/components/rasa/home/HomeHeroCopy";
import { HomeHeroLcpImage } from "@/components/rasa/home/HomeHeroLcpImage";
import { HomeHeroSideImages } from "@/components/rasa/home/HomeHeroSideImages";

/** Server shell: LCP image is not inside a client boundary; hero copy renders first, media second. */
export function HomeHeroSection() {
  return (
    <section className="overflow-x-clip bg-plum text-white">
      <div className="mx-auto grid max-w-[1240px] grid-cols-1 items-center gap-6 px-4 py-7 sm:grid-cols-[1.05fr_0.95fr] sm:gap-6 sm:px-5 sm:py-9 md:gap-9 md:px-6 md:py-12">
        <HomeHeroCopy />
        <div className="min-w-0 w-full">
          <div className="grid grid-cols-3 gap-2.5 overflow-visible">
            <HomeHeroLcpImage />
            <HomeHeroSideImages />
          </div>
          <p className="mt-2 text-[0.8rem] text-[#d9bfe0]">
            Agam Band and featured festival artists — tap any portrait to explore.
          </p>
        </div>
      </div>
    </section>
  );
}