import type { Metadata } from "next";
import { ARTISTS, byArtistId } from "@/lib/rasa/catalog";

export const SITE_TITLE = "RASA, Roots to Rhythm";

type SeoEntry = {
  title: string;
  description: string;
  /** Canonical path (no origin). */
  path: string;
};

/** Handover SEO titles and meta descriptions (content only). */
const SEO_PAGES: Record<string, SeoEntry> = {
  home: {
    title: "RASA 2027 Bengaluru | Music, Dance & Wellness",
    description:
      "Experience RASA: Roots to Rhythm, 8–10 January 2027 in Bengaluru. Celebrate music, dance and wellness while supporting a meaningful cause.",
    path: "/",
  },
  booking: {
    title: "Book RASA 2027 Tickets | Roots to Rhythm",
    description:
      "Book your tickets for RASA 2027 in Bengaluru, 8–10 January. Enjoy three days of music, dance, wellness and culture.",
    path: "/booking",
  },
  sponsors: {
    title: "RASA 2027 Sponsors & Partners | Roots to Rhythm",
    description:
      "Explore sponsorship and partnership opportunities at RASA 2027 in Bengaluru. Support a celebration of music, dance, wellness and social impact.",
    path: "/sponsors",
  },
  about: {
    title: "About RASA 2027 | Roots to Rhythm Festival",
    description:
      "Discover RASA, Roots to Rhythm, a celebration of music, dance and wellness in Bengaluru from 8–10 January 2027.",
    path: "/about",
  },
  events: {
    title: "RASA 2027 Events | Music, Dance & Wellness",
    description:
      "Explore the RASA 2027 lineup in Bengaluru. Discover music, dance, wellness sessions and cultural experiences from 8–10 January.",
    path: "/events",
  },
  eventsFri: {
    title: "RASA 2027 Friday Events | Bengaluru",
    description:
      "Explore Friday's RASA 2027 programme in Bengaluru. Discover performances and cultural experiences on 8 January 2027.",
    path: "/events/fri",
  },
  eventsSat: {
    title: "RASA 2027 Saturday Events | Bengaluru",
    description:
      "Discover Saturday's RASA 2027 schedule in Bengaluru. Explore music, dance and wellness experiences on 9 January 2027.",
    path: "/events/sat",
  },
  eventsSun: {
    title: "RASA 2027 Sunday Events | Bengaluru",
    description:
      "Explore Sunday's RASA 2027 programme in Bengaluru. Enjoy music, dance and wellness experiences on 10 January 2027.",
    path: "/events/sun",
  },
  artists: {
    title: "RASA 2027 Artists | Music & Dance Performers",
    description:
      "Discover the artists performing at RASA 2027 in Bengaluru. Explore musicians, dancers and performers joining Roots to Rhythm.",
    path: "/artists",
  },
  exhibitions: {
    title: "RASA 2027 Exhibitions | Bengaluru",
    description:
      "Explore exhibitions at RASA 2027 in Bengaluru. Discover creative displays, artistic experiences and cultural showcases from 8–10 January.",
    path: "/exhibitions",
  },
  faq: {
    title: "RASA 2027 FAQs | Tickets, Events & Venue",
    description:
      "Find answers about RASA 2027, including ticket bookings, event schedules, venue details and visitor information in Bengaluru.",
    path: "/faq",
  },
  partners: {
    title: "RASA 2027 Partners | Roots to Rhythm",
    description:
      "Meet the partners supporting RASA 2027 in Bengaluru. Join a celebration of music, dance, wellness and community impact.",
    path: "/partners",
  },
  stalls: {
    title: "RASA 2027 Stalls | Bengaluru Festival",
    description:
      "Discover the stalls at RASA 2027. Explore products, food and experiences alongside three days of music and culture in Bengaluru.",
    path: "/stalls",
  },
  workshops: {
    title: "RASA 2027 Workshops | Music, Dance & Wellness",
    description:
      "Explore hands-on workshops in the Rehearsal Studio, Banquet Hall and Amphitheatre every Saturday and Sunday. Prices are per person, with limited seats.",
    path: "/workshops",
  },
  venue: {
    title: "RASA 2027 Venue | Prestige Centre Bengaluru",
    description:
      "Find RASA 2027 at Prestige Centre for Performing Arts, Bengaluru. Plan your visit for 8–10 January 2027.",
    path: "/venue",
  },
  team: {
    title: "Meet the RASA 2027 Team | Roots to Rhythm",
    description:
      "Meet the team behind RASA 2027 in Bengaluru. Discover the people bringing together music, dance, wellness and a meaningful fundraiser.",
    path: "/team",
  },
};

const SEO_ARTISTS: Record<string, SeoEntry> = {
  sumanth: {
    title: "Sumanth Manjunath at RASA 2027 | Roots to Rhythm",
    description:
      "Discover Sumanth at RASA 2027 in Bengaluru. Explore the artist's participation in Roots to Rhythm, 8–10 January 2027.",
    path: "/artists/sumanth",
  },
  atha: {
    title: "Atha Beyond at RASA 2027 | Roots to Rhythm",
    description:
      "Discover Atha at RASA 2027 in Bengaluru. Explore the artist's participation in Roots to Rhythm, 8–10 January 2027.",
    path: "/artists/atha",
  },
  shruthi: {
    title: "Chef Shruthi Agrawal at RASA 2027 | Roots to Rhythm",
    description:
      "Discover Shruthi at RASA 2027 in Bengaluru. Explore the artist's participation in Roots to Rhythm, 8–10 January 2027.",
    path: "/artists/shruthi",
  },
  siddharth: {
    title: "Siddharth Venkat (Xenkat) at RASA 2027 | Roots to Rhythm",
    description:
      "Discover Siddharth at RASA 2027 in Bengaluru. Explore the artist's participation in Roots to Rhythm, 8–10 January 2027.",
    path: "/artists/siddharth",
  },
  vinaya: {
    title: "Dr. Vinaya Nair at RASA 2027 | Roots to Rhythm",
    description:
      "Discover Vinaya at RASA 2027 in Bengaluru. Explore the artist's participation in Roots to Rhythm, 8–10 January 2027.",
    path: "/artists/vinaya",
  },
  quinten: {
    title: "Quinten Rutgers at RASA 2027 | Roots to Rhythm",
    description:
      "Discover Quinten at RASA 2027 in Bengaluru. Explore the artist's participation in Roots to Rhythm, 8–10 January 2027.",
    path: "/artists/quinten",
  },
  bhagya: {
    title: "Artist Bhagya Ajaikumar at RASA 2027 | Roots to Rhythm",
    description:
      "Discover Bhagya at RASA 2027 in Bengaluru. Explore the artist's participation in Roots to Rhythm, 8–10 January 2027.",
    path: "/artists/bhagya",
  },
  bickram: {
    title: "Bickram Ghosh at RASA 2027 | Roots to Rhythm",
    description:
      "Discover Bickram at RASA 2027 in Bengaluru. Explore the artist's participation in Roots to Rhythm, 8–10 January 2027.",
    path: "/artists/bickram",
  },
  agam: {
    title: "Agam Band at RASA 2027 | Roots to Rhythm",
    description:
      "Discover Agam at RASA 2027 in Bengaluru. Explore the artist's participation in Roots to Rhythm, 8–10 January 2027.",
    path: "/artists/agam",
  },
  harish: {
    title: "Harish Sivaramakrishnan at RASA 2027 | Roots to Rhythm",
    description:
      "Discover Harish at RASA 2027 in Bengaluru. Explore the artist's participation in Roots to Rhythm, 8–10 January 2027.",
    path: "/artists/harish",
  },
  venkat: {
    title: "Venkatraman S at RASA 2027 | Roots to Rhythm",
    description:
      "Discover Venkat at RASA 2027 in Bengaluru. Explore the artist's participation in Roots to Rhythm, 8–10 January 2027.",
    path: "/artists/venkat",
  },
  vasanth: {
    title: "Dr. Vasanth Kiran at RASA 2027 | Roots to Rhythm",
    description:
      "Discover Vasanth at RASA 2027 in Bengaluru. Explore the artist's participation in Roots to Rhythm, 8–10 January 2027.",
    path: "/artists/vasanth",
  },
  anuradha: {
    title: "Guru Smt. Anuradha Sridhar at RASA 2027 | Roots to Rhythm",
    description:
      "Discover Anuradha at RASA 2027 in Bengaluru. Explore the artist's participation in Roots to Rhythm, 8–10 January 2027.",
    path: "/artists/anuradha",
  },
  ghatam: {
    title: "Ghatam Giridhar Udupa at RASA 2027 | Roots to Rhythm",
    description:
      "Discover Ghatam at RASA 2027 in Bengaluru. Explore the artist's participation in Roots to Rhythm, 8–10 January 2027.",
    path: "/artists/ghatam",
  },
  mysoremanjunath: {
    title: "Dr. Mysore Manjunath at RASA 2027 | Roots to Rhythm",
    description:
      "Discover Mysore Manjunath at RASA 2027 in Bengaluru. Explore the artist's participation in Roots to Rhythm, 8–10 January 2027.",
    path: "/artists/mysoremanjunath",
  },
  vijay: {
    title: "Vijayalakshmi S at RASA 2027 | Roots to Rhythm",
    description:
      "Discover Vijay at RASA 2027 in Bengaluru. Explore the artist's participation in Roots to Rhythm, 8–10 January 2027.",
    path: "/artists/vijay",
  },
  aagnika: {
    title: "Vid. Dr. Aagnika Ajaikumar at RASA 2027 | Roots to Rhythm",
    description:
      "Discover Aagnika at RASA 2027 in Bengaluru. Explore the artist's participation in Roots to Rhythm, 8–10 January 2027.",
    path: "/artists/aagnika",
  },
  "dr-bs-ajaikumar": {
    title: "Dr. B.S. Ajaikumar at RASA 2027 | Roots to Rhythm",
    description:
      "Discover Dr. B.S. Ajaikumar at RASA 2027 in Bengaluru. Festival Patron and Advisor, and host of the Interactive Discussion on Mahabharata.",
    path: "/team/dr-bs-ajaikumar",
  },
  mallika: {
    title: "Mallika Sarabhai at RASA 2027 | Roots to Rhythm",
    description:
      "Discover Mallika at RASA 2027 in Bengaluru. Explore the artist's participation in Roots to Rhythm, 8–10 January 2027.",
    path: "/artists/mallika",
  },
  lourd: {
    title: "Lourd Vijay at RASA 2027 | Roots to Rhythm",
    description:
      "Discover Lourd at RASA 2027 in Bengaluru. Explore the artist's participation in Roots to Rhythm, 8–10 January 2027.",
    path: "/artists/lourd",
  },
  banjo: {
    title: "Banjo Rancho at RASA 2027 | Roots to Rhythm",
    description:
      "Discover Banjo at RASA 2027 in Bengaluru. Explore the artist's participation in Roots to Rhythm, 8–10 January 2027.",
    path: "/artists/banjo",
  },
  labonee: {
    title: "Labonee Mohanta at RASA 2027 | Roots to Rhythm",
    description:
      "Discover Labonee at RASA 2027 in Bengaluru. Explore the artist's participation in Roots to Rhythm, 8–10 January 2027.",
    path: "/artists/labonee",
  },
  jena: {
    title: "Dr. Laxminarayan Jena at RASA 2027 | Roots to Rhythm",
    description:
      "Discover Jena at RASA 2027 in Bengaluru. Explore the artist's participation in Roots to Rhythm, 8–10 January 2027.",
    path: "/artists/jena",
  },
  nimishambha: {
    title: "Sri Nimishambha School of Dance at RASA 2027 | Roots to Rhythm",
    description:
      "Discover Nimishambha at RASA 2027 in Bengaluru. Explore the artist's participation in Roots to Rhythm, 8–10 January 2027.",
    path: "/artists/nimishambha",
  },
  vyjayanthi: {
    title: "Vyjayanthi Kashi at RASA 2027 | Roots to Rhythm",
    description:
      "Discover Vyjayanthi at RASA 2027 in Bengaluru. Explore the artist's participation in Roots to Rhythm, 8–10 January 2027.",
    path: "/artists/vyjayanthi",
  },
};

const PATH_TO_SEO_KEY: Record<string, string> = {
  "/": "home",
  "/booking": "booking",
  "/sponsors": "sponsors",
  "/about": "about",
  "/events": "events",
  "/events/fri": "eventsFri",
  "/events/sat": "eventsSat",
  "/events/sun": "eventsSun",
  "/artists": "artists",
  "/exhibitions": "exhibitions",
  "/faq": "faq",
  "/partners": "partners",
  "/stalls": "stalls",
  "/workshops": "workshops",
  "/venue": "venue",
  "/team": "team",
};

/** Site origin for metadataBase and canonicals (set `NEXT_PUBLIC_SITE_URL` in production). */
export function getSiteOrigin(): string {
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_URL?.trim();
  if (vercel) return `https://${vercel.replace(/\/+$/, "")}`;
  return process.env.NODE_ENV === "production" ? "https://rasafestival.com" : "http://localhost:3000";
}

function entryFromPath(pathname: string): SeoEntry | null {
  const clean = pathname.replace(/\/$/, "") || "/";
  if (clean.startsWith("/team/") && clean !== "/team") {
    const id = clean.split("/")[2] ?? "";
    if (SEO_ARTISTS[id]) return SEO_ARTISTS[id];
    return {
      title: `Team | ${SITE_TITLE}`,
      description: "The people organising RASA.",
      path: `/team/${id}`,
    };
  }
  if (clean.startsWith("/artists/") && clean !== "/artists") {
    const id = clean.split("/")[2] ?? "";
    if (SEO_ARTISTS[id]) return SEO_ARTISTS[id];
    const artist = byArtistId(id);
    if (artist) {
      return {
        title: `${artist.n} at RASA 2027 | Roots to Rhythm`,
        description: `Discover ${artist.n} at RASA 2027 in Bengaluru. Explore the artist's participation in Roots to Rhythm, 8–10 January 2027.`,
        path: `/artists/${id}`,
      };
    }
    return null;
  }
  const key = PATH_TO_SEO_KEY[clean];
  return key ? SEO_PAGES[key] : null;
}

export function rasaSeo(pageKey: keyof typeof SEO_PAGES | string): Metadata {
  const entry = SEO_PAGES[pageKey];
  if (!entry) {
    return { title: SITE_TITLE };
  }
  return buildMetadata(entry);
}

export function rasaArtistSeo(artistId: string): Metadata {
  const publicPath = SEO_ARTISTS[artistId]?.path ?? `/artists/${artistId}`;
  const entry = SEO_ARTISTS[artistId] ?? entryFromPath(publicPath);
  if (!entry) {
    return { title: `Artist | ${SITE_TITLE}` };
  }
  return buildMetadata(entry);
}

function buildMetadata(entry: SeoEntry): Metadata {
  const origin = getSiteOrigin();
  return {
    title: entry.title,
    description: entry.description,
    alternates: {
      canonical: entry.path,
    },
    openGraph: {
      title: entry.title,
      description: entry.description,
      url: `${origin}${entry.path}`,
      type: "website",
      siteName: SITE_TITLE,
    },
  };
}

/** Client-side document.title (full SEO title, not legacy `Page | RASA`). */
export function seoDocumentTitle(pathname: string): string {
  const entry = entryFromPath(pathname);
  return entry?.title ?? SEO_PAGES.home.title;
}

/** @deprecated Use `seoDocumentTitle` — kept for any legacy imports. */
export function formatDocumentTitle(page: string): string {
  return page;
}

/** @deprecated Use `seoDocumentTitle` via pathname. */
export function pageTitleLabel(pathname: string): string {
  const entry = entryFromPath(pathname);
  if (entry) return entry.title;
  if (pathname.startsWith("/admin")) return "Admin";
  return SITE_TITLE;
}

/** @deprecated Prefer `rasaSeo`. */
export function rasaTitle(page: string): Metadata {
  const labels: Record<string, keyof typeof SEO_PAGES | string> = {
    Home: "home",
    Programme: "events",
    Workshops: "workshops",
    "Art Exhibitions": "exhibitions",
    Stalls: "stalls",
    Artists: "artists",
    Tickets: "booking",
    FAQ: "faq",
    "Why RASA": "about",
    Team: "team",
    Sponsors: "sponsors",
    "Sponsors & Partners": "sponsors",
    "Make a difference": "partners",
    "Festival Venue": "venue",
  };
  const key = labels[page];
  if (key && SEO_PAGES[key]) return rasaSeo(key);
  const artist = ARTISTS.find((a) => a.n === page);
  if (artist) return rasaArtistSeo(artist.id);
  return { title: `${page} | ${SITE_TITLE}` };
}