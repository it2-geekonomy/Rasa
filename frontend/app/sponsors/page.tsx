import { SponsorsActions } from "@/components/rasa/SponsorsActions";
import { SponsorsShowcase } from "@/components/rasa/SponsorsShowcase";
import { rasaSeo } from "@/lib/rasa/metadata";
import { SPONSOR_TIERS } from "@/lib/rasa/sponsors-api";

export const metadata = rasaSeo("sponsors");
import { PageHero } from "@/components/rasa/PageHero";
import { PageBody } from "@/components/rasa/motion/PageBody";
import { btn, btnLine, lead, note, wrapTight } from "@/lib/rasa/ui";

export default function SponsorsPage() {
  return (
    <>
      <PageHero
        title="Sponsors & Partners"
        lead="Our festival sponsors, partners and sponsorship tiers for RASA 2027."
      />
      <PageBody className={wrapTight}>
        <section aria-labelledby="current-sponsors-heading">
          <h2 id="current-sponsors-heading" className="font-display text-[clamp(1.5rem,3vw,2rem)]">
            Our Sponsors & Partners
          </h2>
          <p className={lead}>Thank you to the partners supporting RASA, Roots to Rhythm.</p>

          <SponsorsShowcase />
        </section>

        <section className="mt-12" aria-labelledby="sponsorship-tiers-heading">
          <h2 id="sponsorship-tiers-heading" className="font-display text-[clamp(1.5rem,3vw,2rem)]">
            Sponsorship Tiers
          </h2>
          <p className={lead}>
            Partner with RASA across our sponsorship tiers, or view the sponsorship proposal for details.
          </p>

          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-rasa border border-line bg-line sm:grid-cols-3 lg:grid-cols-6">
            {SPONSOR_TIERS.map((tier) => (
              <div key={tier.key} className="flex flex-col bg-white">
                <div className="h-2 w-full" style={{ backgroundColor: tier.accent }} aria-hidden="true" />
                <div className="flex flex-1 items-center px-4 py-4">
                  <h3 className="font-display text-base font-semibold text-plum">{tier.label}</h3>
                </div>
              </div>
            ))}
          </div>

          <p className={note}>
            In-kind partners welcome for transport, travel, hotel stay and food &amp; drinks. Contributions to HCG Foundation are exempt under Section 80G of the Income Tax Act.
          </p>
        </section>

        <h2 className="mt-11 font-display text-[clamp(1.5rem,3vw,2rem)]">Sponsor RASA</h2>
        <p className={lead}>Read the sponsorship proposal to see how your brand can be part of RASA.</p>
        <SponsorsActions />
        <h2 className="mt-11 font-display text-[clamp(1.5rem,3vw,2rem)]">Festival reach</h2>
        <p className={lead}>Planning for 2,400+ visitors across three days.</p>
        <h2 className="mt-11 font-display text-[clamp(1.5rem,3vw,2rem)]">Where Your Support Matters</h2>
        <p className={lead}>
          Sponsor support helps cover artist fees, venue, production, sound, lighting, travel, hospitality and festival operations.
        </p>
        <h2 className="mt-11 font-display text-[clamp(1.5rem,3vw,2rem)]">Contact for sponsorship</h2>
        <p className={lead}>Mr. Feros Khan, HCG Foundation</p>
        <div className="mt-3.5 flex flex-wrap gap-2.5">
          <a className={btn} href="https://wa.me/919663727663" target="_blank" rel="noopener noreferrer">
            WhatsApp HCG Foundation
          </a>
          <a className={btnLine} href="mailto:hcgfoundation@gmail.com">
            hcgfoundation@gmail.com
          </a>
        </div>
        <p className={`${lead} mt-[18px]`}>IHDUA</p>
        <div className="flex flex-wrap gap-2.5">
          <a className={btn} href="https://wa.me/919448363862" target="_blank" rel="noopener noreferrer">
            WhatsApp IHDUA
          </a>
          <a className={btnLine} href="mailto:madhu@ihdua.org">
            madhu@ihdua.org
          </a>
        </div>
      </PageBody>
    </>
  );
}
