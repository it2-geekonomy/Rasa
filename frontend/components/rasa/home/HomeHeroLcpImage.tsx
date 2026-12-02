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
      className="col-span-2 isolate aspect-[16/9] overflow-hidden rounded-[14px] bg-plum-d sm:aspect-[3/2]"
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
        className="size-full object-cover"
      />
    </div>
  );
}