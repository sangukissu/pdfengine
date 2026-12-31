// Fixed names only. Do not pass file, report or error data to analytics.
type CheckerEvent = "pdf_check_started" | "pdf_check_completed" | "pdf_check_unavailable"
  | "form_check_started" | "form_check_completed" | "form_check_unavailable"
  | "tab_check_started" | "tab_check_completed" | "tab_check_unavailable";

export function recordCheck(name: CheckerEvent) {
  try {
    const analytics = (window as Window & { oa?: { track?: (event: CheckerEvent) => void } }).oa;
    analytics?.track?.(name);
  } catch {
    // A blocked tracker should never interrupt a local check.
  }
}
