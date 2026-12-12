import { site } from "./content";
import { Chip } from "./Mark";
import "./tour.css";

const { tour } = site;

export function Tour() {
  return (
    <section className="panel ink hw" id="product" aria-labelledby="hw-h">
      <div className="wrap hw-spread">
        <header>
          <Chip n={1}>{tour.chip}</Chip>
          <h2 className="h2" id="hw-h">{tour.title} <span>{tour.outcome}</span></h2>
        </header>
        <ol className="hw-steps" role="list">
          {tour.steps.map((step, i) => (
            <li key={step.name}>
              <span className="hw-n" aria-hidden="true">0{i + 1}</span>
              <div>
                <h3>{step.name}</h3>
                <p>{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
