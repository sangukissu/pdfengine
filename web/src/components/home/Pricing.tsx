import { AGENCY_SUBSCRIPTION, PACKS } from "@/data/plans";
import { site } from "./content";
import { Head } from "./Mark";
import "./pricing.css";

/*
 * The real packs and the agency plan (data/plans.ts), in order of size. Under each price, one small page per
 * twenty-page document the plan covers, so the difference between 60 and 5,000 pages is something you can see.
 * Buttons go into the app (/credits), where buying happens.
 */
const p = site.pricing;
const fmt = new Intl.NumberFormat("en-US");
const money = (n: number) => `$${Number.isInteger(n) ? fmt.format(n) : n.toFixed(Math.round(n * 1000) % 10 ? 3 : 2)}`;

type Plan = { key: string; name: string; price: number; per: string; pages: number; unit: string; perPage: number; text: string; href: string; cta: string; monthly?: boolean };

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
  monthly: true,
};
// the agency plan sits in the middle, between the packs a person buys and the packs an office buys
const plans = [...packs.slice(0, 2), agency, ...packs.slice(2)];

export function Pricing() {
  return (
    <section className="panel mist pri" id="pricing" aria-labelledby="pri-h">
      <div className="wrap">
        <Head n={4} chip={p.chip} title={p.title} lead={p.lead} id="pri-h" />
      </div>
      <div className="wrap pri-row">
        {plans.map((plan) => {
          const docs = Math.round(plan.pages / 20);
          return (
            <article className={`pri-plan${plan.monthly ? " on" : ""}`} key={plan.key}>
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
                About {fmt.format(docs)} twenty-page documents{plan.monthly ? " a month" : ""} · {money(plan.perPage)} a page
              </p>
              <p className="pri-text">{plan.text}</p>
              <a className={`pill ${plan.monthly ? "white" : "grey"}`} href={plan.href}>
                {plan.cta}
              </a>
            </article>
          );
        })}
      </div>
      <p className="pri-foot">
        {p.free} {p.custom.text}{" "}
        <a className="cta-more" href={p.custom.href}>
          {p.custom.label}
        </a>
      </p>
    </section>
  );
}
