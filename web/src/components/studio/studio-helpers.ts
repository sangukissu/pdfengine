import type {
  DocumentAST,
  FigureBlock,
  FormFieldBlock,
  ListItem,
  TextRun,
} from "@/lib/a11y/ast-schema";

export const BCP47_LANGUAGES: Array<{ code: string; label: string; rtl?: boolean }> = [
  { code: "en", label: "English (en)" },
  { code: "en-US", label: "English — United States (en-US)" },
  { code: "en-GB", label: "English — United Kingdom (en-GB)" },
  { code: "es", label: "Spanish (es)" },
  { code: "es-MX", label: "Spanish — Mexico (es-MX)" },
  { code: "fr", label: "French (fr)" },
  { code: "fr-CA", label: "French — Canada (fr-CA)" },
  { code: "de", label: "German (de)" },
  { code: "it", label: "Italian (it)" },
  { code: "pt", label: "Portuguese (pt)" },
  { code: "pt-BR", label: "Portuguese — Brazil (pt-BR)" },
  { code: "nl", label: "Dutch (nl)" },
  { code: "sv", label: "Swedish (sv)" },
  { code: "da", label: "Danish (da)" },
  { code: "no", label: "Norwegian (no)" },
  { code: "fi", label: "Finnish (fi)" },
  { code: "pl", label: "Polish (pl)" },
  { code: "cs", label: "Czech (cs)" },
  { code: "ro", label: "Romanian (ro)" },
  { code: "hu", label: "Hungarian (hu)" },
  { code: "el", label: "Greek (el)" },
  { code: "tr", label: "Turkish (tr)" },
  { code: "ru", label: "Russian (ru)" },
  { code: "uk", label: "Ukrainian (uk)" },
  { code: "ar", label: "Arabic — RTL (ar)", rtl: true },
  { code: "he", label: "Hebrew — RTL (he)", rtl: true },
  { code: "fa", label: "Persian / Farsi — RTL (fa)", rtl: true },
  { code: "ur", label: "Urdu — RTL (ur)", rtl: true },
  { code: "hi", label: "Hindi (hi)" },
  { code: "bn", label: "Bengali (bn)" },
  { code: "th", label: "Thai (th)" },
  { code: "vi", label: "Vietnamese (vi)" },
  { code: "id", label: "Indonesian (id)" },
  { code: "zh-Hans", label: "Chinese — Simplified (zh-Hans)" },
  { code: "zh-Hant", label: "Chinese — Traditional (zh-Hant)" },
  { code: "ja", label: "Japanese (ja)" },
  { code: "ko", label: "Korean (ko)" },
];

export function isRtlLang(lang: string): boolean {
  const base = lang.toLowerCase().split("-")[0];
  return base === "ar" || base === "he" || base === "fa" || base === "ur";
}

export function normalizeListItem(item: ListItem | TextRun[]): ListItem {
  if (Array.isArray(item)) {
    return { indent: 0, runs: item };
  }
  // Spread first so fields the editor doesn't touch (the source's label number) survive an edit.
  return {
    ...item,
    indent: Math.max(0, Math.min(4, item.indent ?? 0)),
    runs: item.runs ?? [],
  };
}

export function figureAssetPath(fig: FigureBlock): string | null {
  const candidate = fig.image_r2_key || fig.r2_key || null;
  if (!candidate) return null;
  const clean = candidate.replace(/^\/+/, "");
  if (clean.startsWith("figures/")) {
    // Strip legacy `figures/<docId>/<file>` -> `figures/<file>`
    const parts = clean.split("/");
    if (parts.length === 3) return `figures/${parts[2]}`;
    return clean;
  }
  const idx = clean.indexOf("figures/");
  if (idx >= 0) return clean.slice(idx);
  return `figures/${fig.id}.png`;
}

/**
 * Estimates whether a figure's normalized [ymin, xmin, ymax, xmax] (0..1000) bbox
 * corresponds to a small decorative icon (<80px on a standard ~816x1056 page).
 */
export function isSmallIconFigure(fig: FigureBlock): boolean {
  if (!fig.bbox || fig.bbox.length !== 4) return false;
  const [ymin, xmin, ymax, xmax] = fig.bbox;
  const wPx = Math.abs(xmax - xmin) * 0.816;
  const hPx = Math.abs(ymax - ymin) * 1.056;
  return wPx > 0 && hPx > 0 && wPx < 80 && hPx < 80;
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderRunsHtml(runs: TextRun[]): string {
  return runs
    .map((r) => {
      if (r.math_latex != null) {
        const expr = r.math_latex.trim();
        const spoken = (r.math_spoken || "").trim();
        if (!expr && !spoken) return "";
        return `<code role="math" aria-label="${escapeHtml(spoken || expr)}">${escapeHtml(expr || spoken)}</code>`;
      }
      let out = escapeHtml(r.text);
      if (r.code) out = `<code>${out}</code>`;
      const color = r.color && /^#[0-9a-fA-F]{6}$/.test(r.color) && !r.href ? r.color : null;
      if (r.bold || color) out = color ? `<strong style="color:${color}">${out}</strong>` : `<strong>${out}</strong>`;
      if (r.italic) out = `<em>${out}</em>`;
      if (r.sup) out = `<sup>${out}</sup>`;
      if (r.sub) out = `<sub>${out}</sub>`;
      if (r.href) {
        out = `<a href="${escapeHtml(r.href)}">${out}</a>`;
      }
      return out;
    })
    .join("");
}

/**
 * Generates a clean sandboxed WCAG 2.1 AA HTML preview for the Review Studio
 * `[Source Page] | [Live HTML Output]` comparison toggle.
 */
export function buildLiveHtmlPreview(ast: DocumentAST, pageFilter?: number): string {
  const dir = isRtlLang(ast.lang) ? "rtl" : "ltr";
  const blocks = pageFilter
    ? ast.blocks.filter((b) => b.page === pageFilter)
    : ast.blocks;

  const bodyHtml = blocks
    .map((b) => {
      switch (b.type) {
        case "heading": {
          const lvl = Math.min(6, Math.max(1, b.level));
          return `<h${lvl}>${escapeHtml(b.text)}</h${lvl}>`;
        }
        case "paragraph":
          return `<p>${renderRunsHtml(b.runs)}</p>`;
        case "list": {
          const tag = b.ordered ? "ol" : "ul";
          const items = b.items
            .map((it) => {
              const norm = normalizeListItem(it);
              const pad = norm.indent > 0 ? ` style="margin-inline-start:${norm.indent * 1.25}rem"` : "";
              const value = b.ordered && norm.number != null ? ` value="${norm.number}"` : "";
              return `<li${value}${pad}>${renderRunsHtml(norm.runs)}</li>`;
            })
            .join("");
          return `<${tag}>${items}</${tag}>`;
        }
        case "table": {
          const cap = b.caption ? `<caption>${escapeHtml(b.caption)}</caption>` : "";
          const rowsHtml = b.rows
            .map((row, rIdx) => {
              const cells = row
                .map((c, cIdx) => {
                  const isTh =
                    c.is_header ||
                    rIdx < b.header_rows ||
                    (b.has_row_headers && cIdx === 0);
                  const tag = isTh ? "th" : "td";
                  const scope = isTh
                    ? rIdx < b.header_rows
                      ? ' scope="col"'
                      : ' scope="row"'
                    : "";
                  const cs = c.colspan > 1 ? ` colspan="${c.colspan}"` : "";
                  const rs = c.rowspan > 1 ? ` rowspan="${c.rowspan}"` : "";
                  const inner = c.runs && c.runs.length > 0 ? renderRunsHtml(c.runs) : escapeHtml(c.text).replaceAll("\n", "<br>");
                  return `<${tag}${scope}${cs}${rs}>${inner}</${tag}>`;
                })
                .join("");
              return `<tr>${cells}</tr>`;
            })
            .join("");
          return `<div style="overflow-x:auto"><table>${cap}<tbody>${rowsHtml}</tbody></table></div>`;
        }
        case "figure":
          if (b.is_decorative) return "";
          return `<figure><div class="fig-box">[Figure: ${escapeHtml(b.alt_text || "Missing alt text")}]</div>${
            b.caption ? `<figcaption>${escapeHtml(b.caption)}</figcaption>` : ""
          }</figure>`;
        case "math": {
          const expr = b.latex.trim();
          const spoken = b.spoken_alt.trim();
          if (!expr && !spoken) return "";
          return `<p role="math" aria-label="${escapeHtml(spoken || expr)}"><code>${escapeHtml(expr || spoken)}</code></p>`;
        }
        case "quote":
          return `<blockquote>${renderRunsHtml(b.runs)}</blockquote>`;
        case "code":
          return `<pre><code>${escapeHtml(b.code)}</code></pre>`;
        case "form_field":
          // As the engine draws it: the label, then a blank. Source copies feed the web form only.
          if (b.source_field) return "";
          return `<p>${escapeHtml((b.label || b.field_name).replace(/:\s*$/, ""))}${b.required ? " (required)" : ""} <span aria-hidden="true" style="display:inline-block;min-width:12rem;border-bottom:1px solid #6b7280">&nbsp;</span></p>`;
      }
    })
    .join("\n");

  const firstPage = Math.min(...ast.blocks.map((b) => b.page || 1), 1);
  const showTitle = !pageFilter || pageFilter === firstPage;
  const fontStack =
    ast.style?.font_family === "serif"
      ? '"Liberation Serif", Georgia, "Times New Roman", serif'
      : 'Inter, system-ui, -apple-system, sans-serif';

  return `<!doctype html>
<html lang="${escapeHtml(ast.lang)}" dir="${dir}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(ast.title)}</title>
<style>
  body { font-family: ${fontStack}; color: #111827; line-height: 1.55; padding: 1.5rem 1.75rem; margin: 0 auto; max-width: 70ch; font-size: 13.5px; }
  h1 { font-size: 1.45rem; line-height: 1.22; color: #0f172a; margin: 0 0 0.85rem; }
  h2 { font-size: 1.15rem; line-height: 1.25; color: #0f172a; margin: 1.25rem 0 0.45rem; }
  h3, h4 { font-size: 1rem; line-height: 1.3; color: #0f172a; margin: 1rem 0 0.35rem; }
  a { color: #0f4c81; text-decoration: underline; text-underline-offset: 2px; }
  table { border-collapse: collapse; width: 100%; margin: 0.9rem 0; font-size: 12.5px; }
  th, td { border: 1px solid #64748b; padding: 0.4rem 0.55rem; text-align: start; vertical-align: top; }
  th { background: #f1f5f9; font-weight: 700; color: #0f172a; }
  caption { text-align: start; font-weight: 700; margin-bottom: 0.35rem; }
  blockquote { border-inline-start: 3px solid #334155; margin: 0.75rem 0; padding-inline-start: 0.85rem; color: #1f2937; }
  pre { background: #f8fafc; border: 1px solid #cbd5e1; padding: 0.7rem; border-radius: 5px; overflow-x: auto; font-size: 12px; }
  .fig-box { background: #f8fafc; border: 1px dashed #64748b; padding: 0.6rem; border-radius: 5px; font-size: 12px; color: #334155; }
</style>
</head>
<body>
  <main>
    ${showTitle ? `<h1>${escapeHtml(ast.title)}</h1>` : ""}
    ${bodyHtml || "<p><em>No content blocks on this page.</em></p>"}
  </main>
</body>
</html>`;
}

/**
 * Generates a 100% script-free WCAG 2.1 AA HTML5 `<form>` preview for the
 * Review Studio `Web Form Preview` tab.
 */
export function buildScriptFreeWebFormHtml(
  title: string,
  lang: string,
  fields: FormFieldBlock[]
): string {
  const dir = isRtlLang(lang) ? "rtl" : "ltr";
  const bySection = new Map<string, FormFieldBlock[]>();
  for (const f of fields) {
    const sec = f.section?.trim() || "Form Fields";
    const list = bySection.get(sec) ?? [];
    list.push(f);
    bySection.set(sec, list);
  }

  const fieldsets = Array.from(bySection.entries())
    .map(([sec, list]) => {
      const controls = list
        .map((f) => {
          const fid = `f_${escapeHtml(f.id)}`;
          const helpId = f.help_text ? `${fid}_help` : "";
          const reqAttr = f.required ? " required" : "";
          const reqStar = f.required ? ' <span aria-hidden="true">*</span>' : "";
          const descAttr = helpId ? ` aria-describedby="${helpId}"` : "";
          const helpHtml = f.help_text
            ? `<p id="${helpId}" class="help">${escapeHtml(f.help_text)}</p>`
            : "";

          if (f.field_type === "checkbox") {
            return `<div class="field-row"><label class="check-label"><input type="checkbox" id="${fid}" name="${escapeHtml(f.field_name || f.id)}"${reqAttr}${descAttr} /> ${escapeHtml(f.label || f.field_name)}${reqStar}</label>${helpHtml}</div>`;
          }
          if (f.field_type === "radio" && f.options.length > 0) {
            const radios = f.options
              .map(
                (opt, i) =>
                  `<label class="check-label"><input type="radio" name="${escapeHtml(f.field_name || f.id)}" value="${escapeHtml(opt)}"${i === 0 && f.required ? " required" : ""} /> ${escapeHtml(opt)}</label>`
              )
              .join("");
            return `<fieldset class="sub-group"><legend>${escapeHtml(f.label || f.field_name)}${reqStar}</legend>${radios}${helpHtml}</fieldset>`;
          }
          if (f.field_type === "select") {
            const opts = f.options
              .map((opt) => `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`)
              .join("");
            return `<div class="field-row"><label for="${fid}">${escapeHtml(f.label || f.field_name)}${reqStar}</label><select id="${fid}" name="${escapeHtml(f.field_name || f.id)}"${reqAttr}${descAttr}><option value="">Select…</option>${opts}</select>${helpHtml}</div>`;
          }
          if (f.field_type === "textarea") {
            return `<div class="field-row"><label for="${fid}">${escapeHtml(f.label || f.field_name)}${reqStar}</label><textarea id="${fid}" name="${escapeHtml(f.field_name || f.id)}" rows="3"${reqAttr}${descAttr}>${escapeHtml(f.value || "")}</textarea>${helpHtml}</div>`;
          }
          const inputType =
            f.field_type === "date" ||
            f.field_type === "email" ||
            f.field_type === "tel" ||
            f.field_type === "number"
              ? f.field_type
              : "text";
          return `<div class="field-row"><label for="${fid}">${escapeHtml(f.label || f.field_name)}${reqStar}</label><input type="${inputType}" id="${fid}" name="${escapeHtml(f.field_name || f.id)}" value="${escapeHtml(f.value || "")}"${reqAttr}${descAttr} />${helpHtml}</div>`;
        })
        .join("\n");

      return `<fieldset><legend>${escapeHtml(sec)}</legend>${controls}</fieldset>`;
    })
    .join("\n");

  return `<!doctype html>
<html lang="${escapeHtml(lang)}" dir="${dir}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)} — Accessible Web Form</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; line-height: 1.5; padding: 1.25rem; margin: 0; font-size: 14px; }
  fieldset { border: 1px solid #cbd5e1; border-radius: 8px; padding: 1rem; margin-bottom: 1rem; }
  legend { font-weight: 700; padding: 0 0.4rem; color: #020617; }
  .field-row { margin-bottom: 0.85rem; display: flex; flex-direction: column; gap: 0.25rem; }
  label { font-weight: 600; font-size: 13px; }
  .check-label { display: inline-flex; align-items: center; gap: 0.4rem; font-weight: 500; margin-inline-end: 1rem; }
  input[type="text"], input[type="date"], input[type="email"], input[type="tel"], input[type="number"], select, textarea {
    border: 1px solid #94a3b8; border-radius: 6px; padding: 0.45rem 0.6rem; font-size: 14px; width: 100%; box-sizing: border-box;
  }
  .help { margin: 0; font-size: 12px; color: #475569; }
  @media print { body { padding: 0; } fieldset { break-inside: avoid; } }
</style>
</head>
<body>
  <main>
    <h1>${escapeHtml(title)}</h1>
    <form method="post" action="#">
      ${fieldsets || "<p>No form fields defined yet.</p>"}
    </form>
  </main>
</body>
</html>`;
}
