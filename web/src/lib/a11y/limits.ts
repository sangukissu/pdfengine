/** Shared by the server and the browser check; keep this file free of imports. */

/** Pages one job reads. Longer files are fixed a range at a time. */
export const MAX_PAGES_PER_JOB = 50;
/** The engine refuses longer files (triage `page_limit_exceeded`); split them first. */
export const MAX_TOTAL_PAGES = 150;
