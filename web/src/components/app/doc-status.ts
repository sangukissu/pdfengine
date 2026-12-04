import type { Tone } from "./ui";

/** What a document's state means to the person who uploaded it, in their words. */
export interface StatusInput {
  status: string;
  pageCount: number;
  pagesProcessed: number;
  creditsRefunded: boolean;
  triageTier?: string | null;
}

export function describeStatus(d: StatusInput): { label: string; tone: Tone } {
  switch (d.status) {
    case "uploading":
      return { label: "Uploading", tone: "busy" };
    case "auditing":
      return { label: "Checking", tone: "busy" };
    case "audited":
    case "previewing":
      return d.triageTier === "red"
        ? { label: "Can't be fixed", tone: "bad" }
        : { label: "Ready to fix", tone: "neutral" };
    case "processing":
      return {
        label: d.pageCount > 0 ? `Fixing · ${Math.min(d.pagesProcessed, d.pageCount)} of ${d.pageCount}` : "Fixing",
        tone: "busy",
      };
    case "review":
    case "review_ready":
      return { label: "Ready to review", tone: "warn" };
    case "compiling":
      return { label: "Making files", tone: "busy" };
    case "verified":
      return { label: "Done", tone: "good" };
    case "failed":
      return { label: d.creditsRefunded ? "Failed · pages refunded" : "Failed", tone: "bad" };
    default:
      return { label: d.status.replace(/_/g, " "), tone: "neutral" };
  }
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}

export function shortDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const sameYear = d.getUTCFullYear() === new Date().getUTCFullYear();
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
    timeZone: "UTC",
  });
}
