// import { FusionVipPopup } from "@/components/rasa/home/FusionVipPopup";
import { HomeContent } from "@/components/rasa/home/HomeContent";
import { HomeHeroSection } from "@/components/rasa/home/HomeHeroSection";
import { EV } from "@/lib/rasa/catalog";
import {
  HOME_LCP_DESKTOP,
  HOME_LCP_MOBILE,
  HOME_LCP_SIZES,
} from "@/lib/rasa/home-lcp";
import { rasaSeo } from "@/lib/rasa/metadata";
import { preload } from "react-dom";

export const metadata = rasaSeo("home");

const HOME_LCP_SRCSET = `${HOME_LCP_MOBILE.src} ${HOME_LCP_MOBILE.width}w, ${HOME_LCP_DESKTOP.src} ${HOME_LCP_DESKTOP.width}w`;

export default function HomePage() {
  preload(HOME_LCP_MOBILE.src, {
    as: "image",
    fetchPriority: "high",
    type: "image/webp",
    imageSrcSet: HOME_LCP_SRCSET,
    imageSizes: HOME_LCP_SIZES,
  });

  const real = EV.filter((e) => e.ty !== "brk");
  const stats = [
    [real.length, "scheduled slots across three days"],
    [real.filter((e) => e.ws).length, "workshops and hands-on sessions"],
    [real.filter((e) => e.ty === "perf").length, "performances and talks"],
    [2, "causes supported"],
  ] as const;

  return (
    <>
      <HomeHeroSection />
      <HomeContent stats={stats} />
      {/* <FusionVipPopup /> */}
    </>
  );
}