import { AGENCY_SUBSCRIPTION, PACKS } from "@/data/plans";
import { site } from "./content";
import { Head, Go, Check } from "./Mark";
import "./pricing.css";

/*
 * The real packs and the agency plan (data/plans.ts), in order of size. Under each price, one small page per
 * twenty-page document the plan covers, so the difference between 60 and 5,000 pages is something you can see.
 * The four packs sit in one row at the section's width; the monthly plan is a wide band below them.
 * Buttons go into the app (/credits), where buying happens.
 */
const p = site.pricing;
const fmt = new Intl.NumberFormat("en-US");
const money = (n: number) => `$${Number.isInteger(n) ? fmt.format(n) : n.toFixed(Math.round(n * 1000) % 10 ? 3 : 2)}`;

type Plan = { key: string; name: string; price: number; per: string; pages: number; unit: string; perPage: number; text: string; href: string; cta: string };

const packs: Plan[] = PACKS.map((k) => ({
  key: k.code,
  name: k.name,
  price: k.priceUsd,
  per: "one time",
  pages: k.pages,
  unit: "pages that never expire",
  perPage: k.perPageUsd,
  text: k.audience,
  href: `/credits?pack=${k.code}`,
  cta: `Buy ${fmt.format(k.pages)} pages`,
}));
const agency: Plan = {
  key: AGENCY_SUBSCRIPTION.code,
  name: AGENCY_SUBSCRIPTION.name,
  price: AGENCY_SUBSCRIPTION.priceUsd,
  per: "a month",
  pages: AGENCY_SUBSCRIPTION.pagesPerMonth,
  unit: "pages a month; unused pages roll over",
  perPage: AGENCY_SUBSCRIPTION.perPageUsd,
  text: AGENCY_SUBSCRIPTION.audience,
  href: `/credits?plan=${AGENCY_SUBSCRIPTION.code}`,
  cta: "Start the agency plan",
};
/*
 * What the team band promises next to its price. Every line has to be true of AGENCY_SUBSCRIPTION in data/plans.ts.
 */
// TODO(human): fill in three short lines for the team band
const teamPerks: string[] = [];

const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

/** One pack: price, pages, one small page per twenty-page document, and the brand button. */
function PackCard({ plan }: { plan: Plan }) {
  const docs = Math.round(plan.pages / 20);
  return (
    <article className="pri-plan">
      <h3>{plan.name}</h3>
      <p className="pri-price">
        <b>{money(plan.price)}</b>
        <span>{plan.per}</span>
      </p>
      <p className="pri-pages">
        <b>{fmt.format(plan.pages)}</b> {plan.unit}
      </p>
      <div className="pri-docs" aria-hidden="true">
        {Array.from({ length: docs }, (_, i) => (
          <i key={i} />
        ))}
      </div>
      <p className="pri-about">
        About {fmt.format(docs)} twenty-page documents · {money(plan.perPage)} a page
      </p>
      <p className="pri-text">{plan.text}</p>
      <Go className="pri-go" href={plan.href}>
        {plan.cta}
      </Go>
    </article>
  );
}

/*
 * The monthly plan, as a wide band under the packs. Where a pack shows its documents all at once, the band shows
 * them as a year: one column of small pages for each month the plan runs.
 */
function TeamBand({ plan }: { plan: Plan }) {
  const docs = Math.round(plan.pages / 20);
  return (
    <article className="pri-team">
      <div className="pri-team-id">
        <p className="pri-team-kicker">Monthly plan</p>
        <h3>{plan.name}</h3>
        <p className="pri-price">
          <b>{money(plan.price)}</b>
          <span>{plan.per}</span>
        </p>
        <p className="pri-text">{plan.text}</p>
      </div>
      <figure className="pri-year">
        <div className="pri-months" aria-hidden="true">
          {MONTHS.map((m, i) => (
            <div className="pri-month" key={i}>
              <div className="pri-month-docs">
                {Array.from({ length: docs }, (_, j) => (
                  <i key={j} />
                ))}
              </div>
              <span>{m}</span>
            </div>
          ))}
        </div>
        <figcaption>
          <b>{fmt.format(plan.pages)}</b> pages a month, about {fmt.format(docs)} twenty-page documents · {money(plan.perPage)} a page
        </figcaption>
      </figure>
      <div className="pri-team-act">
        {teamPerks.length > 0 && (
          <ul className="pri-perks">
            {teamPerks.map((t) => (
              <li key={t}>
                <Check className="pri-check" />
                {t}
              </li>
            ))}
          </ul>
        )}
        <Go className="pri-go" href={plan.href}>
          {plan.cta}
        </Go>
      </div>
    </article>
  );
}

export function Pricing() {
  return (
    <section className="panel mist pri" id="pricing" aria-labelledby="pri-h">
      <div className="wrap">
        <Head n={4} chip={p.chip} title={p.title} lead={p.lead} id="pri-h">
          <div className="pri-free">
            <Go href={site.links.upload}>{site.hero.cta}</Go>
            <span>{p.free}</span>
          </div>
        </Head>
        <div className="pri-row">
          {packs.map((plan) => (
            <PackCard plan={plan} key={plan.key} />
          ))}
        </div>
        <TeamBand plan={agency} />
        <p className="pri-foot">
          {p.custom.text}{" "}
          <a className="cta-more" href={p.custom.href}>
            {p.custom.label}
          </a>
        </p>
      </div>
    </section>
  );
}
