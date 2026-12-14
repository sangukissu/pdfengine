import { z } from "zod";

const guidance = {
  text: "Some words could not be matched. Check the text against the original.",
  numbers: "Check numbers, signs, amounts and dates against the original.",
  links: "Check the destinations of external links.",
  fields: "There may be fewer fillable controls than in the original.",
  choices: "Check the choices and order in the drop-down lists.",
  tables: "Check whether a table lost its structure.",
  figures: "Check for a missing image or an image replaced by a description.",
  unreadable: "This page has no reliable text for comparison. Check the reading order, names, numbers and dates against the original. If a passage is illegible, get a clearer copy before publishing.",
};
const labels = { pdf: "PDF", html: "web page", form: "web form", canvas: "Canvas" };

export const DeliveryAuditSchema = z.object({
  pages_compared: z.number().int().nonnegative(),
  pages_blank: z.number().int().nonnegative(),
  findings: z.array(z.object({
    code: z.enum(["text", "numbers", "links", "fields", "choices", "tables", "figures", "unreadable"]),
    pages: z.array(z.number().int().positive()),
    outputs: z.array(z.enum(["pdf", "html", "form", "canvas"])),
  })),
});

export type DeliveryAudit = z.infer<typeof DeliveryAuditSchema>;

/** A reflowed export can put the same source page on several output pages. */
export function deliveryNotes(report?: DeliveryAudit | null) {
  return (report?.findings ?? []).flatMap(({ code, pages, outputs }) => {
    const affected = outputs.map((format) => labels[format]).join(", ");
    const text = affected ? `${guidance[code]} Check the saved files (${affected}).` : guidance[code];
    return pages.map((page) => ({ page, text }));
  });
}
