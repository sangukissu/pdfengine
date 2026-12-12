import { FileCheckIcon } from "@/components/icons";
import { site } from "./content";
import { Cta } from "./Mark";
import { ReadingPattern } from "./ReadingPattern";
import "./hero.css";

const { hero } = site;

export function Hero() {
  return (
    <section className="hero" id="top">
      <div className="hero-field">
        <div className="hero-copy">
          <div className="hero-checks">
            <FileCheckIcon size={20} aria-hidden="true" />
            {site.tour.win.checks.n} automated PDF/UA-1 checks
          </div>
          <h1>{hero.title} <em>{hero.outcome}</em> <span>{hero.benefit}</span></h1>
          <p>{hero.lead}</p>
          <div className="hero-actions"><Cta /></div>
        </div>
        <ReadingPattern />
      </div>
      <div className="hero-proof">
        <p>{hero.proof.lead}</p>
        <ul>
          {hero.proof.names.map(name => <li key={name}>{name}</li>)}
        </ul>
      </div>
    </section>
  );
}
