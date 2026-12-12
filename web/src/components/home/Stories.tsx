import examples from "@/data/examples.json";
import { site } from "./content";
import { Check, Head } from "./Mark";
import "./stories.css";

/*
 * Real public PDFs as they were posted, and what PDFtoUA made from them (data/examples.json, the files in
 * public/examples). One card per file; the cards stick and stack as the page scrolls, each with its receipt:
 * failed checks before and after, checks passed, words matched, and the files it came back as.
 * A server component: the data never reaches the browser as script.
 */
const s = site.proof;
const fmt = new Intl.NumberFormat("en-US");

export function Stories() {
  const files = s.files.map((f) => ({ ...f, e: examples.find((x) => x.slug === f.slug)! }));
  return (
    <section className="sec st" id="examples" aria-labelledby="st-h">
      <div className="wrap">
        <Head n={2} chip={s.chip} title={s.title} lead={s.lead} id="st-h">
          <a className="cta-more" href={s.cta.href}>{s.cta.label}</a>
        </Head>
        <div className="st-stack">
          {files.map(({ slug, name, e }, i) => (
            <article className="st-card" key={slug} style={{ "--i": i } as React.CSSProperties} aria-labelledby={`st-${slug}`}>
              <div className="st-pages">
                <figure>
                  <img src={`/examples/${slug}/original.png`} alt="" width={640} height={829} loading="lazy" decoding="async" />
                  <figcaption>{s.original}</figcaption>
                </figure>
                <figure>
                  <img src={`/examples/${slug}/accessible.png`} alt="" width={640} height={829} loading="lazy" decoding="async" />
                  <figcaption className="on">{s.rebuilt}</figcaption>
                </figure>
              </div>
              <div className="st-receipt">
                <p className="st-top">
                  <span className="st-kind">{e.kind}</span>
                  <span className="st-n">0{i + 1} / 0{files.length}</span>
                </p>
                <h3 id={`st-${slug}`}>{name}</h3>
                <p className="st-origin">
                  {e.origin} · {s.pages(e.pages)}
                </p>
                <div className="st-score">
                  <s>{fmt.format(e.before.failedChecks)}</s>
                  <b>{e.after.failedChecks}</b>
                  <span>{s.failed}</span>
                </div>
                <dl className="st-facts">
                  <div>
                    <dt>{s.passed}</dt>
                    <dd>{fmt.format(e.after.passedChecks)}</dd>
                  </div>
                  <div>
                    <dt>{e.fidelity ? s.words : "Text"}</dt>
                    <dd>{e.fidelity ? `${fmt.format(e.fidelity.wordsMatched)} of ${fmt.format(e.fidelity.wordsTotal)}` : s.scan}</dd>
                  </div>
                </dl>
                <ul className="st-files">
                  {[...s.outputs, ...(e.files.webForm ? [s.form] : [])].map((o) => (
                    <li key={o}>
                      <Check />
                      {o}
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
