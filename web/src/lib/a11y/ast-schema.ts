import { z } from "zod";
import type { DeliveryAudit } from "./delivery";

export const MAX_SLIM_AST_BYTES = 500 * 1024; // 500 KiB hard ceiling for Worker RAM safety

export const TextRunSchema = z.object({
  text: z.string().default(""),
  bold: z.boolean().default(false),
  italic: z.boolean().default(false),
  code: z.boolean().default(false),
  sup: z.boolean().default(false).optional(),
  sub: z.boolean().default(false).optional(),
  href: z.string().nullable().optional(),
  math_latex: z.string().nullable().optional(),
  math_spoken: z.string().nullable().optional(),
  footnote_text: z.string().nullable().optional(),
  lang: z.string().nullable().optional(),
  // The source's colour for this run ("#rrggbb"); the engine darkens it to pass contrast.
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
});

export const TableCellSchema = z.object({
  text: z.string().default(""),
  runs: z.array(TextRunSchema).nullable().optional(),
  colspan: z.number().int().min(1).max(20).default(1),
  rowspan: z.number().int().min(1).max(20).default(1),
  is_header: z.boolean().nullable().optional(),
  header_scope: z
    .enum(["col", "row", "colgroup", "rowgroup", "both", "none"])
    .nullable()
    .optional(),
});

export const HeadingBlockSchema = z.object({
  type: z.literal("heading"),
  id: z.string().min(1),
  page: z.number().int().min(1).default(1),
  level: z.number().int().min(1).max(6),
  text: z.string(),
});

export const ParagraphBlockSchema = z.object({
  type: z.literal("paragraph"),
  id: z.string().min(1),
  page: z.number().int().min(1).default(1),
  runs: z.array(TextRunSchema).default([]),
});

export const ListItemSchema = z.object({
  indent: z.number().int().min(0).max(4).default(0),
  ordered: z.boolean().nullable().optional(),
  // The label number the source printed ("6" for "[6]"), kept across page breaks.
  number: z.number().int().min(0).max(100000).nullable().optional(),
  runs: z.array(TextRunSchema).default([]),
});

export const ListBlockSchema = z.object({
  type: z.literal("list"),
  id: z.string().min(1),
  page: z.number().int().min(1).default(1),
  ordered: z.boolean().default(false),
  // Label pattern such as "[1]", "(a)" or "1.a."; absent means "1.".
  numbering: z.string().max(32).nullable().optional(),
  items: z.array(z.union([ListItemSchema, z.array(TextRunSchema)])).default([]),
});

export const TableBlockSchema = z.object({
  type: z.literal("table"),
  id: z.string().min(1),
  page: z.number().int().min(1).default(1),
  caption: z.string().nullable().optional(),
  summary: z.string().nullable().optional(),
  header_rows: z.number().int().min(0).max(5).default(1),
  has_row_headers: z.boolean().default(false),
  force_landscape: z.boolean().nullable().optional(),
  rows: z.array(z.array(TableCellSchema)).default([]),
});

export const FigureKindSchema = z.enum([
  "chart",
  "diagram",
  "photo",
  "map",
  "logo",
  "seal_stamp",
  "signature",
  "letterhead",
  "decorative",
]);

export const FigureBlockSchema = z.object({
  type: z.literal("figure"),
  id: z.string().min(1),
  page: z.number().int().min(1).default(1),
  r2_key: z.string().nullable().optional(),
  image_r2_key: z.string().nullable().optional(),
  local_path: z.string().nullable().optional(),
  image_data_uri: z.string().nullable().optional(),
  bbox: z.array(z.number()).nullable().optional(),
  alt_text: z.string().default(""),
  caption: z.string().nullable().optional(),
  figure_kind: FigureKindSchema.nullable().optional(),
  is_decorative: z.boolean().default(false),
  needs_human_alt_review: z.boolean().default(false).optional(),
});

export const MathBlockSchema = z.object({
  type: z.literal("math"),
  id: z.string().min(1),
  page: z.number().int().min(1).default(1),
  latex: z.string(),
  spoken_alt: z.string(),
  display: z.boolean().default(true),
});

export const QuoteBlockSchema = z.object({
  type: z.literal("quote"),
  id: z.string().min(1),
  page: z.number().int().min(1).default(1),
  runs: z.array(TextRunSchema).default([]),
});

export const CodeBlockSchema = z.object({
  type: z.literal("code"),
  id: z.string().min(1),
  page: z.number().int().min(1).default(1),
  language: z.string().nullable().optional(),
  code: z.string(),
});

export const FormFieldBlockSchema = z.object({
  type: z.literal("form_field"),
  id: z.string().min(1),
  page: z.number().int().min(1).default(1),
  field_name: z.string().default(""),
  label: z.string().default(""),
  field_type: z
    .enum([
      "text",
      "textarea",
      "checkbox",
      "radio",
      "select",
      "date",
      "signature",
      "email",
      "tel",
      "number",
    ])
    .default("text"),
  required: z.boolean().default(false),
  options: z.array(z.string()).default([]),
  section: z.string().nullable().optional(),
  help_text: z.string().nullable().optional(),
  value: z.string().nullable().optional(),
  // Copied from the source PDF's own fillable field: feeds the web form only.
  source_field: z.boolean().default(false),
  hide_label: z.boolean().default(false),
});

export const BlockSchema = z.discriminatedUnion("type", [
  HeadingBlockSchema,
  ParagraphBlockSchema,
  ListBlockSchema,
  TableBlockSchema,
  FigureBlockSchema,
  MathBlockSchema,
  QuoteBlockSchema,
  CodeBlockSchema,
  FormFieldBlockSchema,
]);

export const PageMetaSchema = z.object({
  page: z.number().int().min(1),
  native_input_count: z.number().int().positive().nullable().optional(),
  is_scanned: z.boolean().default(false),
  text_layer_trust: z.string().nullable().optional(),
  word_recall: z.number().nullable().optional(),
  numeric_recall: z.number().nullable().optional(),
  low_recall_warning: z.boolean().default(false),
  native_word_count: z.number().int().default(0),
  native_number_count: z.number().int().default(0),
  extracted_word_count: z.number().int().default(0),
  page_webp_r2_key: z.string().nullable().optional(),
  rotation_applied: z.number().int().nullable().optional(),
  was_two_up_split: z.boolean().nullable().optional(),
  is_blank: z.boolean().nullable().optional(),
  ocr_warnings: z.array(z.string()).default([]).optional(),
  review_warnings: z.array(z.string()).optional(),
});

export const BookmarkItemSchema = z.object({
  level: z.number().int().min(1).max(6),
  title: z.string(),
  page: z.number().int().min(1),
});

// The source PDF's look, measured at extraction so the rebuilt file reads as the same document.
export const DocumentStyleSchema = z.object({
  font_family: z.enum(["serif", "sans"]).default("sans"),
  body_size_pt: z.number().min(6).max(24).nullable().optional(),
  justify: z.boolean().default(false),
  paper: z.enum(["us-letter", "a4", "us-legal"]).nullable().optional(),
});

export const DocumentASTSchema = z.object({
  title: z.string().min(1, "Document title is required"),
  lang: z.string().min(2).max(16).default("en"),
  author: z.string().nullable().optional(),
  source_filename: z.string().nullable().optional(),
  orientation: z
    .enum(["portrait", "landscape", "slides_16_9", "slide_16_9", "mixed"])
    .optional(),
  document_mode: z
    .enum(["standard", "slides", "slide_deck", "web_form", "wide_table", "reflow"])
    .optional(),
  has_toc: z.boolean().optional(),
  bookmarks: z.array(BookmarkItemSchema).optional(),
  page_image_paths: z
    .union([z.record(z.string(), z.string()), z.array(z.string())])
    .optional(),
  page_range_start: z.number().int().min(1).nullable().optional(),
  page_range_end: z.number().int().min(1).nullable().optional(),
  flagged_pages: z.array(z.number().int().min(1)).optional(),
  pages_meta: z.array(PageMetaSchema).default([]),
  blocks: z.array(BlockSchema).default([]),
  style: DocumentStyleSchema.nullable().optional(),
});

export const AuditWarningSchema = z.object({
  code: z.string(),
  severity: z.enum(["warning", "info", "blocker"]),
  title: z.string(),
  message: z.string(),
});

export const TriageTierSchema = z.enum(["green", "yellow", "red"]);

export const triageSchema = z.object({
  tier: TriageTierSchema,
  mode: z.string(),
  can_remediate: z.boolean(),
  requires_owner_ack: z.boolean().default(false),
  recommended_preview_page: z.number().int().min(1).default(1),
  max_pages_per_job: z.number().int().min(1).default(50),
  headline: z.string().default(""),
  explanation: z.string().default(""),
  warnings: z.array(z.union([z.string(), AuditWarningSchema])).default([]),
  detected_categories: z.array(z.string()).default([]),
  detected_scripts: z.array(z.string()).default([]),
  has_unsupported_scripts: z.boolean().default(false),
  max_table_cols_estimate: z.number().int().min(0).default(0),
  map_page_numbers: z.array(z.number().int()).default([]),
  blank_page_numbers: z.array(z.number().int()).default([]),
  rotated_page_numbers: z.array(z.number().int()).default([]),
  two_up_page_numbers: z.array(z.number().int()).default([]),
  mojibake_page_numbers: z.array(z.number().int()).default([]),
  dirty_ocr_page_numbers: z.array(z.number().int()).default([]),
  vector_text_page_numbers: z.array(z.number().int()).default([]),
  form_field_count_estimate: z.number().int().min(0).default(0),
  is_flat_form: z.boolean().default(false),
});

export const TriageSchema = triageSchema;

export type TextRun = z.infer<typeof TextRunSchema>;
export type ListItem = z.infer<typeof ListItemSchema>;
export type Block = z.infer<typeof BlockSchema>;
export type HeadingBlock = z.infer<typeof HeadingBlockSchema>;
export type TableBlock = z.infer<typeof TableBlockSchema>;
export type FigureBlock = z.infer<typeof FigureBlockSchema>;
export type MathBlock = z.infer<typeof MathBlockSchema>;
export type FormFieldBlock = z.infer<typeof FormFieldBlockSchema>;
export type DocumentAST = z.infer<typeof DocumentASTSchema>;
export type PageMeta = z.infer<typeof PageMetaSchema>;
export type TriageTier = z.infer<typeof TriageTierSchema>;
export type TriageResult = z.infer<typeof triageSchema>;

export class SlimAstError extends Error {
  code: "AST_BASE64_FORBIDDEN" | "AST_TOO_LARGE";
  constructor(code: "AST_BASE64_FORBIDDEN" | "AST_TOO_LARGE", message: string) {
    super(message);
    this.name = "SlimAstError";
    this.code = code;
  }
}

/**
 * Enforces the V2 zero-base64 slim AST invariant (<500 KB serialized JSON,
 * zero `data:image/` base64 URIs inside `FigureBlock.image_data_uri`).
 * Throws `SlimAstError` on violation; returns serialized JSON + byteLength on success.
 */
export function assertSlimAst(
  ast: DocumentAST,
  maxBytes = MAX_SLIM_AST_BYTES
): { serialized: string; byteLength: number } {
  for (const blk of ast.blocks) {
    if (blk.type === "figure" && blk.image_data_uri) {
      const trimmed = blk.image_data_uri.trim().toLowerCase();
      if (trimmed.startsWith("data:image/") || trimmed.startsWith("data:")) {
        throw new SlimAstError(
          "AST_BASE64_FORBIDDEN",
          `Figure "${blk.id}" contains an inline base64 image_data_uri. Store figure assets in R2 via image_r2_key instead.`
        );
      }
    }
  }

  // Older extractions repeat absent values and five false flags on every text run.
  // Both schemas restore these defaults. Keep meaningful false values (e.g. a
  // non-required form field), zeroes, empty strings, and array positions intact.
  const serialized = JSON.stringify(ast, (key, value) => {
    if (value === null) return undefined;
    if (value === false && ["bold", "italic", "code", "sup", "sub"].includes(key)) {
      return undefined;
    }
    return value;
  });
  const byteLength = new TextEncoder().encode(serialized).byteLength;
  if (byteLength > maxBytes) {
    throw new SlimAstError(
      "AST_TOO_LARGE",
      `DocumentAST JSON (${byteLength} bytes) exceeds the ${maxBytes}-byte slim AST limit.`
    );
  }

  return { serialized, byteLength };
}

export function validateSlimAst(
  ast: DocumentAST,
  maxBytes = MAX_SLIM_AST_BYTES
):
  | { ok: true; serialized: string; byteLength: number }
  | { ok: false; code: "AST_BASE64_FORBIDDEN" | "AST_TOO_LARGE"; error: string } {
  try {
    const res = assertSlimAst(ast, maxBytes);
    return { ok: true, ...res };
  } catch (err) {
    if (err instanceof SlimAstError) {
      return { ok: false, code: err.code, error: err.message };
    }
    return {
      ok: false,
      code: "AST_TOO_LARGE",
      error: err instanceof Error ? err.message : "Invalid AST",
    };
  }
}

export interface VeraPdfFailedRule {
  specification: string;
  clause: string;
  test_number: number;
  description: string;
  plain_english: string;
  failed_checks: number;
}

export interface VeraPdfSummary {
  /** Stored alongside the structural audit. Only present on compared exports. */
  delivery_audit?: DeliveryAudit;
  engine: string;
  profile: string;
  is_compliant: boolean;
  passed_rules: number;
  failed_rules_count: number;
  passed_checks: number;
  failed_checks: number;
  failed_rules: VeraPdfFailedRule[];
}

export interface CanvasAllyCheck {
  key: string;
  label: string;
  passed: boolean;
  severity: "critical" | "major" | "minor" | "pass";
  detail: string;
}

export interface AuditWarning {
  code: string;
  severity: "warning" | "info" | "blocker";
  title: string;
  message: string;
}

export interface AuditReport {
  page_count: number;
  file_size_bytes: number;
  sha256: string;
  is_encrypted: boolean;
  is_scanned: boolean;
  scanned_pages: number;
  is_form_pdf: boolean;
  is_tagged: boolean;
  has_title: boolean;
  has_lang: boolean;
  detected_title?: string | null;
  detected_lang?: string | null;
  image_count: number;
  score_0_100: number;
  verapdf: VeraPdfSummary;
  canvas_ally_checks: CanvasAllyCheck[];
  warnings: AuditWarning[];
  page1_thumbnail_data_uri?: string | null;
  page1_thumbnail_path?: string | null;
  recommended_preview_thumbnail_path?: string | null;
  page1_thumbnail_r2_key?: string | null;
  preview_thumbnail_r2_key?: string | null;
  has_xfa?: boolean;
  has_portfolio?: boolean;
  has_signatures?: boolean;
  is_owner_restricted?: boolean;
  verapdf_skipped_reason?: string | null;
  triage?: TriageResult | null;
}

export interface ExtractResponse {
  document_id: string;
  status: "review_ready" | "review" | "preview_ready" | "failed";
  page_count: number;
  word_recall_min?: number | null;
  ast: DocumentAST;
  preview_html?: string | null;
  preview_r2_key?: string | null;
  preview_verapdf?: VeraPdfSummary | null;
  verapdf_after?: VeraPdfSummary | null;
  figures_extracted: number;
  error?: string | null;
}

export interface CompileResponse {
  document_id: string;
  delivery_audit?: DeliveryAudit | null;
  verified_zero_errors: boolean;
  repair_pass_used: boolean;
  verapdf_after: VeraPdfSummary;
  canvas_ally_passed: number;
  canvas_ally_total: number;
  pdf_sha256?: string | null;
  pdf_size_bytes: number;
  html_size_bytes: number;
  canvas_html_size_bytes: number;
  certificate_size_bytes: number;
  web_form_size_bytes?: number;
  zip_size_bytes?: number;
  error?: string | null;
}

function listItemText(item: TextRun[] | { runs: TextRun[] }): string {
  const runs = Array.isArray(item) ? item : item.runs;
  return spokenRuns(runs);
}

const FIELD_TYPE_WORDS: Record<string, string> = {
  text: "short answer",
  textarea: "long answer",
  checkbox: "checkbox",
  radio: "choose one",
  select: "dropdown",
  date: "date",
  signature: "signature",
  email: "email",
  tel: "phone number",
  number: "number",
};

/** Runs as read aloud: formulas by their spoken form, and a link said once even when it spans several runs. */
function spokenRuns(runs: TextRun[]): string {
  let out = "";
  let i = 0;
  while (i < runs.length) {
    const r = runs[i];
    if (r.math_latex != null) {
      out += r.math_spoken?.trim() || r.math_latex.trim();
      i++;
    } else if (r.math_spoken) {
      out += r.math_spoken;
      i++;
    } else if (r.href) {
      let text = "";
      while (i < runs.length && runs[i].href === r.href && runs[i].math_latex == null && !runs[i].math_spoken) text += runs[i++].text;
      out += text.trim() ? `${text} (link)` : text;
    } else {
      out += r.text;
      i++;
    }
  }
  return out;
}

/** "en-US" → "English (United States)"; falls back to the code if the runtime can't name it. */
function languageName(code: string): string {
  try {
    return new Intl.DisplayNames(["en"], { type: "language" }).of(code) || code;
  } catch {
    return code;
  }
}

/** A text outline of the rebuilt blocks in reading order. Actual screen reader output varies. */
export function buildScreenReaderScript(
  ast: DocumentAST
): Array<{ id: string; role: string; spoken: string }> {
  const lines: Array<{ id: string; role: string; spoken: string }> = [
    {
      id: "doc-meta",
      role: "Opens with",
      spoken: `${ast.title}. Read in ${languageName(ast.lang)}.`,
    },
  ];

  for (const blk of ast.blocks) {
    switch (blk.type) {
      case "heading":
        lines.push({ id: blk.id, role: `Heading ${blk.level}`, spoken: blk.text });
        break;
      case "paragraph":
        lines.push({
          id: blk.id,
          role: "Paragraph",
          spoken: spokenRuns(blk.runs),
        });
        break;
      case "list": {
        const items = blk.items.map(listItemText);
        lines.push({
          id: blk.id,
          role: blk.ordered ? "Numbered list" : "List",
          spoken: `${items.length} ${items.length === 1 ? "item" : "items"}: ${
            blk.ordered ? items.map((t, i) => `${i + 1}. ${t}`).join("  ") : items.join(" · ")
          }`,
        });
        break;
      }
      case "table": {
        const cols = blk.rows[0]?.reduce((sum, c) => sum + (c.colspan || 1), 0) || 0;
        const heads = blk.rows[0]?.map((c) => c.text.trim()).filter(Boolean) ?? [];
        lines.push({
          id: blk.id,
          role: "Table",
          spoken: `${blk.caption ? `${blk.caption}. ` : ""}${blk.rows.length} rows, ${cols} columns.${
            heads.length ? ` Columns: ${heads.join(", ")}.` : ""
          }`,
        });
        break;
      }
      case "figure":
        lines.push({
          id: blk.id,
          role: blk.is_decorative ? "Decoration" : "Image",
          spoken: blk.is_decorative
            ? "Skipped."
            : `${blk.alt_text.trim() || "No description yet."}${blk.caption ? ` Caption: ${blk.caption}` : ""}`,
        });
        break;
      case "math":
        lines.push({
          id: blk.id,
          role: "Formula",
          spoken: blk.spoken_alt.trim() || blk.latex.trim() || "Formula needs text.",
        });
        break;
      case "quote":
        lines.push({ id: blk.id, role: "Quote", spoken: spokenRuns(blk.runs) });
        break;
      case "code":
        lines.push({ id: blk.id, role: "Code", spoken: blk.code });
        break;
      case "form_field":
        if (blk.source_field) break; // feeds the web form only; not on the page
        lines.push({
          id: blk.id,
          role: "Question",
          spoken: `${blk.label || blk.field_name || "Untitled question"}. ${
            FIELD_TYPE_WORDS[blk.field_type] ?? "answer"
          }${blk.required ? ", required" : ""}.`,
        });
        break;
    }
  }
  return lines;
}
