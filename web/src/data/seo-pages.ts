import { CORE_TOOL_PAGES } from "./seo/core-pages";
import { ALTERNATIVE_PAGES, MASTER_COMPARISON_TABLE } from "./seo/alternatives";
import { COMPLIANCE_GUIDES } from "./seo/guides-compliance";
import { EDUCATION_GUIDES } from "./seo/guides-education";
import { GOV_CMS_FORMAT_GUIDES } from "./seo/guides-gov-cms";
import { AUTHORING_GUIDES } from "./seo/guides-authoring";
import { STATE_VERTICAL_GUIDES } from "./seo/guides-states-verticals";
import { PDF_ERROR_PAGES, PDF_ERROR_LIST } from "./seo/errors";
import type { GuidePageSpec } from "./seo/types";

export * from "./seo/types";
export { CORE_TOOL_PAGES } from "./seo/core-pages";
export { ALTERNATIVE_PAGES, MASTER_COMPARISON_TABLE, type MasterComparisonEntry } from "./seo/alternatives";
export { PDF_ERROR_PAGES, PDF_ERROR_LIST } from "./seo/errors";

export const GUIDE_PAGES: Record<string, GuidePageSpec> = {
  ...COMPLIANCE_GUIDES,
  ...STATE_VERTICAL_GUIDES,
  ...AUTHORING_GUIDES,
  ...EDUCATION_GUIDES,
  ...GOV_CMS_FORMAT_GUIDES,
};

export const GUIDE_LIST: readonly GuidePageSpec[] = Object.values(GUIDE_PAGES);
export const ALTERNATIVE_LIST = Object.values(ALTERNATIVE_PAGES);
export const CORE_TOOL_LIST = Object.values(CORE_TOOL_PAGES);
