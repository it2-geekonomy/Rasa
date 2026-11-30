import type { ArtistContact } from "@/lib/rasa/types";

const igIcon = (
  <svg viewBox="0 0 24 24" aria-hidden className="size-6 fill-current">
    <path d="M7.03.084c-1.28.06-2.15.264-2.91.563-.79.308-1.46.72-2.12 1.388-.67.668-1.08 1.337-1.38 2.127-.3.764-.5 1.636-.552 2.914-.056 1.278-.069 1.688-.063 4.947.006 3.259.021 3.667.082 4.947.061 1.277.264 2.148.564 2.911.308.789.72 1.457 1.388 2.123.668.666 1.337 1.074 2.129 1.38.763.295 1.636.496 2.913.552 1.277.056 1.688.069 4.946.063 3.258-.006 3.668-.021 4.948-.081 1.28-.061 2.147-.265 2.91-.563.789-.309 1.458-.72 2.123-1.388.665-.668 1.074-1.338 1.38-2.128.296-.763.497-1.636.552-2.912.056-1.281.069-1.69.063-4.948-.006-3.258-.021-3.667-.081-4.946-.061-1.28-.264-2.149-.563-2.912-.308-.789-.72-1.457-1.388-2.123C21.298 1.33 20.628.921 19.838.616 19.074.321 18.202.12 16.924.065 15.647.009 15.236-.005 11.977.001 8.718.008 8.31.022 7.03.084m.14 21.693c-1.17-.051-1.805-.245-2.229-.408-.56-.216-.96-.477-1.382-.895-.422-.418-.681-.819-.9-1.378-.164-.423-.362-1.058-.417-2.228-.06-1.265-.072-1.644-.079-4.848-.007-3.204.005-3.583.061-4.848.05-1.169.246-1.805.408-2.228.216-.561.476-.96.895-1.382.419-.422.818-.681 1.378-.9.423-.165 1.058-.361 2.227-.417 1.265-.06 1.645-.072 4.848-.079 3.203-.007 3.583.005 4.849.061 1.169.051 1.805.245 2.228.408.561.216.96.475 1.382.895.422.419.682.818.9 1.379.165.422.362 1.056.417 2.226.06 1.266.074 1.645.08 4.848.006 3.203-.006 3.583-.061 4.848-.051 1.17-.245 1.806-.408 2.229-.216.56-.476.96-.895 1.381-.419.421-.818.681-1.378.9-.422.165-1.058.361-2.226.417-1.266.059-1.645.072-4.849.079-3.205.007-3.583-.006-4.848-.061M16.953 5.586A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.442M5.839 12.012c.007 3.403 2.771 6.156 6.173 6.149 3.403-.007 6.157-2.77 6.151-6.173-.006-3.403-2.771-6.157-6.174-6.15-3.403.007-6.156 2.771-6.15 6.174M8 12.008a4 4 0 1 1 4.008 3.992A4 4 0 0 1 8 12.008" />
  </svg>
);

export function ContactRow({ contact }: { contact: ArtistContact }) {
  const c = contact;
  const items: React.ReactNode[] = [];

  if (c.ig) {
    items.push(
      <a
        key="ig"
        className="cico flex size-12 items-center justify-center rounded-full border-2 border-plum bg-white text-plum no-underline hover:bg-plum hover:text-white"
        href={`https://www.instagram.com/${c.ig}/`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Instagram @${c.ig}`}
      >
        {igIcon}
      </a>,
    );
  }

  if (c.web) {
    items.push(
      <a
        key="web"
        className="cico flex size-12 items-center justify-center rounded-full border-2 border-plum bg-white text-plum no-underline hover:bg-plum hover:text-white"
        href={`https://${c.web}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Website ${c.web}`}
      >
        <svg viewBox="0 0 24 24" className="size-6 stroke-current" fill="none" strokeWidth={2}>
          <circle cx="12" cy="12" r="10" />
          <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
      </a>,
    );
  }

  if (c.ph) {
    const trimmed = c.ph.trim();
    const rawDigits = trimmed.replace(/[^\d]/g, "");
    const digits = rawDigits.length === 10 ? `91${rawDigits}` : rawDigits;
    const href = /^https?:\/\//i.test(trimmed) ? trimmed : digits ? `https://wa.me/${digits}` : "";
    if (href) {
      items.push(
        <a
          key="ph"
          className="cico flex size-12 items-center justify-center rounded-full border-2 border-plum bg-white text-plum no-underline hover:bg-plum hover:text-white"
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={c.phl || `WhatsApp ${c.ph}`}
        >
          <svg viewBox="0 0 24 24" className="size-6 fill-current" aria-hidden>
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
          </svg>
        </a>,
      );
    }
  }

  if (c.em) {
    items.push(
      <a
        key="em"
        className="cico flex size-12 items-center justify-center rounded-full border-2 border-plum bg-white text-plum no-underline hover:bg-plum hover:text-white"
        href={`mailto:${c.em}`}
        aria-label={`Email ${c.em}`}
      >
        <svg viewBox="0 0 24 24" className="size-6 stroke-current" fill="none" strokeWidth={2}>
          <rect x="2" y="4" width="20" height="16" rx="2" />
          <path d="m22 7-10 6L2 7" />
        </svg>
      </a>,
    );
  }

  return (
    <div className="my-1 flex flex-wrap items-center gap-2.5" role="group" aria-label="Contact">
      {items}
    </div>
  );
}