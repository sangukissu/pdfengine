import { useState } from "react";
import { FileCheckIcon, FileCodeIcon, FileIcon } from "@/components/icons";
import { site } from "./content";
import { Arrow, Check } from "./Mark";
import { Bars, Paper } from "./Report";
import "./studio.css";

const { report, tour: { win } } = site;

function Review({ text, onEdit }: { text: string; onEdit: (next: string) => void }) {
  return (
    <div className="sw-detail">
      <h3>{win.alt.title}</h3>
      <p>{report.chartTitle}</p>
      <Bars />
      <label htmlFor="sw-alt">{win.alt.label}</label>
      <textarea id="sw-alt" maxLength={win.alt.max} value={text} onChange={event => onEdit(event.target.value)} />
      <div className="sw-note">
        <button type="button" onClick={() => onEdit(win.alt.text)} disabled={text === win.alt.text}>Reset sample</button>
        <span>{text.length} / {win.alt.max}</span>
      </div>
    </div>
  );
}

function Checks() {
  const { checks } = win;
  return (
    <div className="sw-detail">
      <h3 className="sw-score">{checks.n} <span>/ {checks.n}</span></h3>
      <p>{checks.label}</p>
      <div className="sw-meter" aria-hidden="true">
        {Array.from({ length: checks.n }, (_, i) => <i key={i} style={{ animationDelay: `${i * 9}ms` }} />)}
      </div>
      <ul className="sw-checks">
        {checks.groups.map(name => <li key={name}><Check />{name}</li>)}
      </ul>
    </div>
  );
}

function Files() {
  return (
    <div className="sw-detail">
      <h3>Your files are ready.</h3>
      <p>Two formats for the same water notice.</p>
      <ul className="sw-files">
        {win.files.map((file, index) => (
          <li key={file.name}>
            {index === 0 ? <FileCheckIcon size={30} /> : <FileCodeIcon size={30} />}
            <span>{file.name}<small>{file.text}</small></span>
          </li>
        ))}
      </ul>
      <a className="sw-examples" href={site.links.examples}>Explore real downloads <Arrow /></a>
    </div>
  );
}

export function Studio({ state }: { state: number }) {
  const [description, setDescription] = useState<string>(win.alt.text);
  return (
    <div className="sw">
      <div className="sw-bar">
        <FileIcon size={16} aria-hidden="true" /> {report.file}
        <span>{state < 2 ? `Page ${report.page} of ${report.pages}` : `${report.pages} pages`}</span>
      </div>
      <div className="sw-scene" key={state}>
        {state === 0 && <Paper />}
        {state === 1 && <Review text={description} onEdit={setDescription} />}
        {state === 2 && <Checks />}
        {state === 3 && <Files />}
      </div>
    </div>
  );
}
