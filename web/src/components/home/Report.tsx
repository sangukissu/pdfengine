import { site } from "./content";

/**
 * The one report the page is about, typeset twice: as the tagged PDF page and as its web page.
 * Each part carries data-el, which the reading ring and the tags find it by. Sizes are in em, so one font-size scales
 * the whole page (set --fs).
 */
const r = site.report;
const max = Math.max(...r.chart.map((c) => c[1]));
/** The tags shown beside the page, by the part they name. The running footer is an artifact: read by nobody. */
const TAGS = [["title", "H1"], ["section", "H2"], ["body", "P"], ["chart", "Figure"], ["table", "Table"], ["next", "H2"], ["foot", "Artifact"]];

function Bars() {
  return (
    <div className="rp-bars" data-el="chart">
      {r.chart.map(([label, v]) => (
        <div className="rp-bar" key={label}>
          <span>{label}</span>
          <b style={{ width: `${(v / max) * 100}%` }} />
          <span>{v}%</span>
        </div>
      ))}
    </div>
  );
}

function Table() {
  const [head, ...rows] = r.table;
  return (
    <div data-el="table">
      <table>
        <thead>
          <tr>{head.map((c) => <th key={c}>{c}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]}>{row.map((c, i) => <td key={i}>{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Paper({ className = "", tags = false }: { className?: string; tags?: boolean }) {
  return (
    <div className={`rp-paper ${className}`} data-side="pdf" aria-hidden="true">
      <div className="rp-mast" data-el="mast">
        <span>{r.org}</span>
        <span>{r.page}</span>
      </div>
      <div className="rp-gap-m" />
      <h3 data-el="title">{r.title}</h3>
      <div className="rp-gap-m" />
      <h4 data-el="section">{r.section}</h4>
      <div className="rp-gap-s" />
      <p data-el="body">{r.body}</p>
      <div className="rp-gap-m" />
      <Bars />
      <div className="rp-gap-m" />
      <Table />
      <div className="rp-gap-m" />
      <h4 data-el="next">{r.next}</h4>
      <div className="rp-gap-s" />
      <p data-el="nextbody">{r.nextBody}</p>
      <div className="rp-foot" data-el="foot">
        <span>{r.footer}</span>
        <span>{r.page}</span>
      </div>
      {tags && (
        <span className="rp-tags">
          {TAGS.map(([el, t], i) => (
            <span className="rp-tag" data-tag={el} key={el} style={{ "--i": i } as React.CSSProperties}>
              {t}
            </span>
          ))}
        </span>
      )}
      <span className="rp-ring" data-ring />
    </div>
  );
}

export function Web({ className = "" }: { className?: string }) {
  return (
    <div className={`rp-web ${className}`} data-side="web" aria-hidden="true">
      <div className="rp-crumb">{r.org} › {r.crumb}</div>
      <h3 data-el="title">{r.title}</h3>
      <div className="rp-gap-m" />
      <h4 data-el="section">{r.section}</h4>
      <div className="rp-gap-s" />
      <p data-el="body">{r.body}</p>
      <div className="rp-gap-m" />
      <Bars />
      <div className="rp-gap-m" />
      <Table />
      <div className="rp-gap-m" />
      <h4 data-el="next">{r.next}</h4>
      <div className="rp-gap-s" />
      <p data-el="nextbody">{r.nextBody}</p>
      <span className="rp-ring" data-ring />
    </div>
  );
}
