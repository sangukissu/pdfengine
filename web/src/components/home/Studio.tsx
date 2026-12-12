import { site } from "./content";
import { Check } from "./Mark";
import { Paper } from "./Report";
import "./studio.css";

/*
 * The Review Studio window, copied from the app's own: its Fix / Check / Download steps, its tabs, and one panel per
 * step. It stands in the hero's evening light, the sun catching its right edge. Used by How it works (one window that
 * follows the steps, and a still per step on phones) and by the last call (the finished file).
 */
const w = site.tour.win;
const max = Math.max(...site.report.chart.map((c) => c[1]));

/** The Review Studio window at one step: 0 rebuilt, 1 review, 2 check, 3 download. */
export function Studio({ state, still = false }: { state: number; still?: boolean }) {
  const now = state < 2 ? 0 : state - 1;
  return (
    <div className={`sw${still ? " still" : ""}`} data-state={state}>
      <div className="sw-bar">
        <span className="sw-file">
          {site.report.file}
          <em>{site.report.pages} pages</em>
        </span>
        <ol className="sw-steps">
          {w.steps.map((s, i) => (
            <li key={s} data-now={i === now || undefined} data-done={i < now || undefined}>
              <i>{i < now ? <Check /> : i + 1}</i>
              {s}
            </li>
          ))}
        </ol>
        <span className="sw-dl">{w.download}</span>
      </div>
      <div className="sw-body">
        {!still && (
          <div className="sw-page">
            <Paper />
          </div>
        )}
        <div className="sw-side">
          <div className="sw-tabs">
            {w.tabs.map((tab, i) => (
              <span key={tab} data-on={(state === 0 && i === 0) || (state === 1 && i === 1) || undefined}>
                {tab}
              </span>
            ))}
          </div>
          <div className="sw-panels">
            <div className="sw-panel p0">
              <ol className="sw-order">
                {w.order.map(([kind, text], i) => (
                  <li key={i}>
                    <span>{i + 1}</span>
                    <b>{kind}</b>
                    <em>{text}</em>
                  </li>
                ))}
                <li className="out">
                  <span>–</span>
                  <b>{w.left[0]}</b>
                  <em>{w.left[1]}</em>
                </li>
              </ol>
            </div>
            <div className="sw-panel p1">
              <p className="sw-k">{w.alt.title}</p>
              <div className="sw-chart" aria-hidden="true">
                {site.report.chart.map(([label, v]) => (
                  <i key={label} style={{ height: `${(v / max) * 100}%` }} />
                ))}
              </div>
              <p className="sw-k">{w.alt.label}</p>
              <p className="sw-alt">{w.alt.text}</p>
              <p className="sw-alt-foot">
                <span>
                  {w.alt.text.length} / {w.alt.max}
                </span>
                <span className="sw-mini">{w.alt.edit}</span>
                <span className="sw-mini">{w.alt.hear}</span>
              </p>
            </div>
            <div className="sw-panel p2">
              <p className="sw-big">
                {w.checks.n}
                <span>
                  of {w.checks.n} {w.checks.label}
                </span>
              </p>
              <ul className="sw-checks">
                {w.checks.groups.map((g) => (
                  <li key={g}>
                    <Check />
                    {g}
                  </li>
                ))}
              </ul>
              <p className="sw-unlock">
                <Check />
                {w.checks.unlocked}
              </p>
            </div>
            <div className="sw-panel p3">
              <ul className="sw-files">
                {w.files.map((f) => (
                  <li key={f.name}>
                    <svg viewBox="0 0 20 20" aria-hidden="true">
                      <path d="M5 2.5h7l3.5 3.5v11a.5.5 0 0 1-.5.5H5a.5.5 0 0 1-.5-.5V3a.5.5 0 0 1 .5-.5Z" fill="none" stroke="currentColor" strokeWidth="1.4" />
                      <path d="M12 2.5V6h3.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
                    </svg>
                    <span>
                      <b>{f.name}</b>
                      <em>{f.text}</em>
                    </span>
                    <i>{w.download}</i>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

