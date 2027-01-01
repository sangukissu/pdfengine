import { FREE_TRIAL_PAGES } from "../../data/plans";
import { GET_STARTED_HREF } from "../../data/site";
import { estimatePacks, MAX_ESTIMATE_PAGES } from "./pack-estimate";

export const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format;

export function parsePages(value: string) {
  const pages = Number(value);
  return /^\d+$/.test(value) && pages > 0 && pages <= MAX_ESTIMATE_PAGES ? pages : null;
}

export function parseAmount(value: string) {
  return /^(?:\d{1,9}(?:\.\d{0,2})?|\.\d{1,2})$/.test(value) ? Number(value) : null;
}

export function purchaseFor(pages: number, trialExcluded: boolean) {
  if (!trialExcluded && Number.isInteger(pages) && pages > 0 && pages <= FREE_TRIAL_PAGES) {
    return {
      label: `First document free per signed-in account (up to ${FREE_TRIAL_PAGES} pages)`,
      cost: 0, leftoverPages: 0, ctaHref: GET_STARTED_HREF,
    };
  }
  return estimatePacks(pages);
}

export function laborCost(pages: number, minutesPerPage: number, hourlyRate: number) {
  const hundredths = Math.round(minutesPerPage * 100) * pages;
  const hourlyCents = Math.round(hourlyRate * 100);
  return { hours: hundredths / 6000, cost: Math.round(hundredths * hourlyCents / 6000) / 100 };
}

export function compareQuote(amount: number, total: number) {
  const cents = Math.round(amount * 100) - Math.round(total * 100);
  if (!cents) return "The vendor quote equals the PDFtoUA total including staff review.";
  return `The vendor quote is ${usd(Math.abs(cents) / 100)} ${cents > 0 ? "above" : "below"} the PDFtoUA total of ${usd(total)} including staff review.`;
}
