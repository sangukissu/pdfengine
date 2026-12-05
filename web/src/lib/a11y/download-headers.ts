export const INLINE_HTML_SANDBOX_CSP =
  "sandbox; default-src 'none'; img-src data:; style-src 'unsafe-inline'";

export interface DownloadFormatSpec {
  format: "pdf" | "html" | "canvas" | "certificate" | "webform" | "zip";
  r2Key: string | null;
  filename: string;
  contentType: string;
}

export interface DownloadableDocKeys {
  filename: string;
  outputPdfR2Key: string | null;
  outputHtmlR2Key: string | null;
  outputCanvasHtmlR2Key: string | null;
  outputCertR2Key: string | null;
  outputWebFormR2Key: string | null;
  outputZipR2Key: string | null;
}

export function resolveDownloadFormat(
  doc: DownloadableDocKeys,
  rawFormat: string | null | undefined
): DownloadFormatSpec | null {
  const format = (rawFormat || "pdf").toLowerCase();
  const stem =
    doc.filename.replace(/\.pdf$/i, "").replace(/[^a-zA-Z0-9._-]/g, "_") || "accessible";

  switch (format) {
    case "pdf":
      return {
        format: "pdf",
        r2Key: doc.outputPdfR2Key,
        filename: `${stem}-PDF-UA-1.pdf`,
        contentType: "application/pdf",
      };
    case "html":
      return {
        format: "html",
        r2Key: doc.outputHtmlR2Key,
        filename: `${stem}-WCAG-2.1-AA.html`,
        contentType: "text/html; charset=utf-8",
      };
    case "webform":
      return {
        format: "webform",
        r2Key: doc.outputWebFormR2Key,
        filename: `${stem}-accessible-web-form.html`,
        contentType: "text/html; charset=utf-8",
      };
    case "canvas":
      return {
        format: "canvas",
        r2Key: doc.outputCanvasHtmlR2Key,
        filename: `${stem}-canvas-paste.html`,
        contentType: "text/html; charset=utf-8",
      };
    case "certificate":
      return {
        format: "certificate",
        r2Key: doc.outputCertR2Key,
        filename: `${stem}-compliance-certificate.pdf`,
        contentType: "application/pdf",
      };
    case "zip":
      return {
        format: "zip",
        r2Key: doc.outputZipR2Key,
        filename: `${stem}-accessible-bundle.zip`,
        contentType: "application/zip",
      };
    default:
      return null;
  }
}

export function buildDownloadHeaders(
  spec: DownloadFormatSpec,
  inline: boolean,
  size?: number
): Record<string, string> {
  const allowInline = inline && spec.format !== "zip";
  let contentType = spec.contentType;
  const headers: Record<string, string> = {
    "content-disposition": allowInline
      ? `inline; filename="${spec.filename}"`
      : `attachment; filename="${spec.filename}"`,
    "cache-control": "private, no-store",
    "x-content-type-options": "nosniff",
  };

  if (allowInline && (spec.format === "html" || spec.format === "webform")) {
    headers["content-security-policy"] = INLINE_HTML_SANDBOX_CSP;
  }

  if (allowInline && spec.format === "canvas") {
    contentType = "text/plain; charset=utf-8";
  }

  headers["content-type"] = contentType;
  if (typeof size === "number" && Number.isFinite(size) && size >= 0) {
    headers["content-length"] = String(size);
  }
  return headers;
}
