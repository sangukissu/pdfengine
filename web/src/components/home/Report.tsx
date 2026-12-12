import { useEffect, useRef } from "react";
import { site } from "./content";

const r = site.report;
const max = Math.max(...r.chart.map((c) => c[1]));

export function Bars() {
  return (
    <div className="rp-bars" data-tag="Figure">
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

export function Paper() {
  const [head, ...rows] = r.table;
  const page = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const paper = page.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tags = paper.querySelectorAll<HTMLElement>("[data-tag]");
    tags.forEach((tag, i) => tag.style.setProperty("--order", String(i)));
    paper.dataset.waiting = "";
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < .25) return;
      delete paper.dataset.waiting;
      observer.disconnect();
    }, { threshold: .25 });
    observer.observe(paper);
    return () => observer.disconnect();
  }, []);
  return (
    <div className="rp-paper" ref={page} aria-hidden="true">
      <div className="rp-mast"><span>{r.org}</span><span>{r.crumb}</span></div>
      <h3 data-tag="H1">{r.title}</h3>
      <h4 data-tag="H2">{r.section}</h4>
      <p data-tag="P">{r.body}</p>
      <Bars />
      <div data-tag="Table">
        <table>
          <thead>
            <tr>{head.map(c => <th key={c}>{c}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row[0]}>{row.map(c => <td key={c}>{c}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
      <h4 data-tag="H2">{r.next}</h4>
      <p>{r.nextBody}</p>
      <div className="rp-foot"><span>{r.footer}</span><span>{r.page}</span></div>
    </div>
  );
}
