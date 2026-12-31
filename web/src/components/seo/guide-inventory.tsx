import { INLINE_LINK, SECONDARY } from "@/components/app/ui";

const sources: Record<string, [string, string][]> = {
  "civicplus": [
    ["CivicPlus instructions for replacing an existing document", "https://www.civicplus.help/municipal-websites-central/docs/replace-an-existing-document"],
  ],
  "california-ab-434-pdf-compliance": [
    ["California Government Code § 11546.7", "https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=GOV&sectionNum=11546.7."],
    ["State website certification form and guidance", "https://webstandards.ca.gov/web-policies/accessibility/"],
    ["DOJ Title II fact sheet", "https://www.ada.gov/resources/2024-03-08-web-rule/"],
  ],
  "pdf-ua-vs-wcag": [
    ["W3C PDF techniques", "https://www.w3.org/WAI/WCAG21/Techniques/#pdf"],
    ["W3C guidance for non-web documents", "https://www.w3.org/TR/wcag2ict-22/"],
    ["Matterhorn Protocol 1.1", "https://pdfa.org/resource/the-matterhorn-protocol/"],
    ["DOJ Title II fact sheet", "https://www.ada.gov/resources/2024-03-08-web-rule/"],
  ],
};

export function GuideInventory({ slug }: { slug: string }) {
  const links = sources[slug];
  if (links) return (
    <nav aria-label="Official references" className="mt-3 flex w-full flex-wrap gap-x-4 gap-y-2 text-sm">
      {links.map(([label, href]) => <a key={href} href={href} className={INLINE_LINK}>{label}</a>)}
    </nav>
  );
  const school = slug === "k12-school-district-pdfs";
  if (!school && slug !== "ada-title-ii-april-2027-checklist") return null;
  return (
    <>
      <a data-oa-event="pdf_template_download" className={SECONDARY} download href={school ? "/resources/school-pdf-inventory.csv" : "/resources/title-ii-pdf-inventory.csv"}>
        Download inventory CSV
      </a>
      <p className="w-full text-sm leading-relaxed text-ink-4">
        {school ? "Five sample school tasks" : "Four sample public services"} with editable owner, due date and retest fields.
        {" "}See the DOJ’s <a className={INLINE_LINK} href="https://www.ada.gov/resources/web-rule-first-steps/">population and deadline instructions</a>
        {" "}and <a className={INLINE_LINK} href="https://www.ada.gov/resources/small-entity-compliance-guide/">guide to exceptions</a>.
      </p>
    </>
  );
}
