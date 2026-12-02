import Image from "next/image";

/** Static LCP block: in initial HTML, fixed box, no GSAP, no blur placeholder bleed. */
export function HomeHeroLcpImage() {
  return (
    <div
      data-hero-lcp
      className="col-span-2 isolate aspect-[16/9] overflow-hidden rounded-[14px] bg-plum-d sm:aspect-[3/2]"
    >
      <Image
        src="/images/agam-hero.jpg"
        alt="Agam Band"
        width={750}
        height={500}
        quality={75}
        priority
        fetchPriority="high"
        placeholder="empty"
        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 600px"
        className="size-full object-cover"
      />
    </div>
  );
}