import type { TextRun } from "@/lib/a11y/ast-schema";
import { FIELD_SM, LABEL } from "@/components/app/ui";

export function hasNotation(runs?: TextRun[] | null) {
  return runs?.some(r => r.math_latex != null || r.sup || r.sub) ?? false;
}

/** Keep the surrounding text, links and individual mathematical runs intact. */
export function NotationFields({ label, runs, onChange }: {
  label: string;
  runs: TextRun[];
  onChange: (next: TextRun[]) => void;
}) {
  function update(index: number, patch: Partial<TextRun>) {
    onChange(runs.map((run, i) => i === index ? { ...run, ...patch } : run));
  }
  return (
    <fieldset className="grid min-w-0 flex-1 gap-2">
      <legend className={LABEL}>{label}</legend>
      {runs.map((run, i) => run.math_latex != null ? (
        <div key={i} className="grid min-w-[12rem] gap-2">
          <label className={LABEL}>
            Formula {i + 1} (LaTeX)
            <input className={`${FIELD_SM} font-mono`} value={run.math_latex}
              placeholder="e.g. \frac{a}{b}"
              onChange={e => update(i, { math_latex: e.target.value, text: e.target.value, math_spoken: null })} />
            <span className="block">Editing the formula clears its spoken description. Leave it blank to regenerate on build.</span>
          </label>
          <label className={LABEL}>
            How a screen reader says formula {i + 1}
            <input className={FIELD_SM} value={run.math_spoken ?? ""}
              placeholder="Leave blank to generate on build"
              onChange={e => update(i, { math_spoken: e.target.value })} />
          </label>
        </div>
      ) : (
        <label key={i} className={LABEL}>
          {run.sup ? "Superscript" : run.sub ? "Subscript" : run.href ? "Link text" : "Text"} {i+1}
          <textarea rows={Math.min(5, Math.ceil(run.text.length / 54) || 1)} className={FIELD_SM}
            value={run.text} onChange={e => update(i, { text: e.target.value })} />
        </label>
      ))}
    </fieldset>
  );
}
