import { RasaImage } from "@/components/rasa/RasaImage";

export function HomeHeroSideImages() {
  return (
    <>
      <div className="overflow-hidden rounded-[14px]">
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
      <div className="overflow-hidden rounded-[14px]">
        <RasaImage
          img="banjo-live"
          alt="Banjo Rancho playing drums on stage"
          className="!aspect-[4/3] !rounded-[14px] sm:!aspect-square"
          width={360}
          height={270}
          sizes="(max-width: 640px) 45vw, (max-width: 1024px) 25vw, 300px"
        />
      </div>
    </>
  );
}