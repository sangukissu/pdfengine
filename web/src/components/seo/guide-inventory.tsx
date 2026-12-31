import { INLINE_LINK, SECONDARY } from "@/components/app/ui";

export function GuideInventory({ slug }: { slug: string }) {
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
