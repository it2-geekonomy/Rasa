import { RasaImage } from "./RasaImage";
import { ph1, ph1In } from "@/lib/rasa/ui";

/** Server hero — no GSAP (About ↔ Team sub-nav must not flash or fade). */
export function StaticPageHero({ title, lead }: { title: string; lead?: string }) {
  return (
    <div className={ph1}>
      <div className={ph1In}>
        <div className="mb-3.5 w-fit max-lg:mb-2.5">
          <RasaImage
            img="logo-white"
            alt="RASA, Roots to Rhythm"
            width={900}
            height={450}
            className="!h-11 !w-auto"
            priority
          />
        </div>
        <h1 className="font-display font-semibold">{title}</h1>
        {lead ? <p>{lead}</p> : null}
      </div>
    </div>
  );
}