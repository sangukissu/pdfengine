"use client";

import { useState } from "react";
import { INLINE_LINK, LABEL, SELECT } from "@/components/app/ui";

const doj = "https://www.ada.gov/resources/web-rule-first-steps/";
const hhs = "https://www.hhs.gov/press-room/hhs-extends-mobile-and-web-accessibility-deadline.html";
const schedules = [
  { label: "Public entity, 50,000 or more", date: "April 26, 2027", href: doj },
  { label: "Public entity, under 50,000", date: "April 26, 2028", href: doj },
  { label: "Special district government", date: "April 26, 2028", href: doj },
  { label: "HHS funding recipient, 15+ employees", date: "May 11, 2027", href: hhs },
  { label: "HHS funding recipient, under 15 employees", date: "May 10, 2028", href: hhs },
];

export function CalculatorDeadlines() {
  const [choice, setChoice] = useState("");
  const rule = schedules.find(item => item.label === choice);
  return (
    <div className="space-y-2">
      <label htmlFor="calc-rule" className={LABEL}>Web accessibility deadline (optional)</label>
      <select id="calc-rule" className={`${SELECT} w-full`} value={choice}
        onChange={event => setChoice(event.target.value)}>
        <option value="">Choose an organization</option>
        {schedules.map(item => <option key={item.label}>{item.label}</option>)}
        <option value="agency">Agency working for a client</option>
      </select>
      <p role="status" className="text-[13px] leading-relaxed text-ink-5">
        {rule ? <>
          <a className={INLINE_LINK} href={rule.href}>
            {rule.href === doj ? "DOJ ADA Title II" : "HHS Section 504"}
          </a>{" "}· {rule.date}. Confirm coverage and exceptions with the agency.
          {rule.href === hhs && " Use blank forms only. Never upload patient data."}
        </> : choice ? "Use the client’s applicable deadline and allow time for acceptance testing."
          : "Check ADA Title II or HHS Section 504 dates. Your choice does not affect pricing."}
      </p>
    </div>
  );
}
