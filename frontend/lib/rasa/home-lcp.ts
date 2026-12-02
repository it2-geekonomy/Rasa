import type { StaticImageData } from "next/image";

import agamDesktopWebp from "../../public/images/agam-hero-lcp.webp";

import agamMobileWebp from "../../public/images/agam-hero-lcp-mobile.webp";



/** Static imports → hashed `/_next/static/media/*` in every production build. */

export const HOME_LCP_MOBILE: StaticImageData = agamMobileWebp;

export const HOME_LCP_DESKTOP: StaticImageData = agamDesktopWebp;



export const HOME_LCP_WIDTH = 640;

export const HOME_LCP_HEIGHT = 427;

export const HOME_LCP_SIZES = "(max-width: 640px) 100vw, 580px";
