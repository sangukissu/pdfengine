import { site } from "./content";
import { Cta } from "./Mark";
import { Footer } from "./Footer";
import "./end.css";

export function End() {
  return (
    <div className="panel ink end">
      <section className="wrap end-call" id="start" aria-labelledby="end-h">
        <h2 id="end-h">{site.end.title}</h2>
        <p className="end-lead">{site.end.lead}</p>
        <Cta dark />
      </section>
      <Footer home />
    </div>
  );
}
