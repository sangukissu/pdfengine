import { STRUCTURE_METADATA_ERRORS } from "./errors-structure";
import { READING_LISTS_ERRORS } from "./errors-reading-lists";
import { TABLES_VISUALS_ERRORS } from "./errors-tables-visuals";
import { FONTS_LINKS_FORMS_ERRORS } from "./errors-fonts-forms";
import type { PdfErrorPageSpec } from "./types";

export const PDF_ERROR_PAGES: Record<string, PdfErrorPageSpec> = {
  ...STRUCTURE_METADATA_ERRORS,
  ...READING_LISTS_ERRORS,
  ...TABLES_VISUALS_ERRORS,
  ...FONTS_LINKS_FORMS_ERRORS,
};

export const PDF_ERROR_LIST: readonly PdfErrorPageSpec[] = Object.values(PDF_ERROR_PAGES);

