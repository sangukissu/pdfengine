import { site } from "./content";
import { Mark } from "./Mark";
import "./footer.css";

/*
 * The site footer, on a dark panel: on the home it closes the last call's panel (End.tsx); on every other public page
 * it stands alone (app/(marketing)/layout.tsx). Its last line is marked the way PDFtoUA marks a running footer: an
 * artifact, left out of the reading order.
 */
const { footer } = site;

export function Footer({ home = false }: { home?: boolean }) {
  return (
    <footer className="ft">
      <div className="wrap ft-grid">
        <div className="ft-brand">
          <a className="ft-logo" href={home ? "#top" : "/"} aria-label={home ? `${site.brand}, back to top` : `${site.brand} home`}>
            <Mark className="ft-mark" />
            {site.brand}
          </a>
          <p>{footer.line}</p>
        </div>
        {footer.columns.map((col) => (
          <nav className="ft-col" aria-label={col.title} key={col.title}>
            <h2>{col.title}</h2>
            <ul>
              {col.links.map((l) => (
                <li key={l.label}>
                  <a href={l.href}>{l.label}</a>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="wrap">
        <div className="ft-run">
          <span className="ft-art" aria-hidden="true">{footer.artifact}</span>
          <span>{footer.legal}</span>
          <span className="ft-note">{footer.run}</span>
        </div>
      </div>
    </footer>
  );
}

/** The footer on its own dark panel, for pages other than the home. */
export function FooterPanel() {
  return (
    <div className="panel ink end solo">
      <Footer />
    </div>
  );
}
