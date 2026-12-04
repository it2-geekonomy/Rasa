import {
  HOME_LCP_DESKTOP,
  HOME_LCP_HEIGHT,
  HOME_LCP_MOBILE,
  HOME_LCP_SIZES,
  HOME_LCP_WIDTH,
} from "@/lib/rasa/home-lcp";

export function HomeHeroLcpImage() {
  const srcSet = `${HOME_LCP_MOBILE.src} ${HOME_LCP_MOBILE.width}w, ${HOME_LCP_DESKTOP.src} ${HOME_LCP_DESKTOP.width}w`;

  return (
    <div
      data-hero-lcp
      className="group relative col-span-3 isolate aspect-[16/9] cursor-pointer overflow-hidden rounded-[14px] bg-plum-d transition-all duration-300 ease-out hover:z-30 hover:-translate-y-1.5 hover:scale-[1.08] hover:shadow-[0_22px_50px_rgba(0,0,0,0.55)] hover:ring-2 hover:ring-white/80 sm:aspect-[3/2]"
    >
      <img
        src={HOME_LCP_MOBILE.src}
        srcSet={srcSet}
        sizes={HOME_LCP_SIZES}
        alt="Agam Band"
        width={HOME_LCP_WIDTH}
        height={HOME_LCP_HEIGHT}
        decoding="async"
        fetchPriority="high"
        className="size-full object-cover transition-transform duration-300 ease-out group-hover:scale-105 group-hover:brightness-105"
      />
    </div>
  );
}