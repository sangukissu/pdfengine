"use client";

import { useState } from "react";
import { LoaderIcon } from "@/components/icons";
import { INSTITUTION_PACKS, formatUsd } from "@/data/plans";
import { ArrowChip, FIELD, FOCUS, HELP, LABEL, Notice, PRIMARY, TEXTAREA } from "@/components/app/ui";

const OTHER = "other";

/** Asks for an invoice or a PO. No account: the request is emailed to us and we reply with an invoice. */
export function InvoiceForm() {
  const [choice, setChoice] = useState<string>(String(INSTITUTION_PACKS[0]?.pages ?? 6000));
  const [otherPages, setOtherPages] = useState("");
  const [state, setState] = useState<{ kind: "idle" } | { kind: "sending" } | { kind: "sent"; email: string } | { kind: "error"; message: string }>({
    kind: "idle",
  });

  async function submit(form: HTMLFormElement) {
    const data = new FormData(form);
    const pages = choice === OTHER ? otherPages.trim() : choice;
    if (!/^\d+$/.test(pages) || Number(pages) < 1) {
      setState({ kind: "error", message: "Enter how many pages you need." });
      return;
    }
    setState({ kind: "sending" });
    try {
      const res = await fetch("/api/invoice-request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: String(data.get("name") ?? ""),
          email: String(data.get("email") ?? ""),
          organization: String(data.get("organization") ?? ""),
          pages,
          poNumber: String(data.get("poNumber") ?? ""),
          notes: String(data.get("notes") ?? ""),
          vendorForms: data.get("vendorForms") === "on",
          website: String(data.get("website") ?? ""),
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error || "The request didn't send. Try again.");
      setState({ kind: "sent", email: String(data.get("email") ?? "") });
    } catch (err) {
      setState({ kind: "error", message: err instanceof Error ? err.message : "The request didn't send. Try again." });
    }
  }

  if (state.kind === "sent") {
    return (
      <Notice tone="good">
        Sent. We&apos;ll reply to <span className="font-medium text-ink">{state.email}</span> with an invoice for your
        office.
      </Notice>
    );
  }

  const sending = state.kind === "sending";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit(e.currentTarget);
      }}
      className="flex flex-col gap-5"
    >
      <fieldset>
        <legend className={LABEL}>Pages</legend>
        <div className="mt-2 grid gap-1.5 sm:grid-cols-3">
          {[...INSTITUTION_PACKS.map((p) => ({ value: String(p.pages), title: `${p.pages.toLocaleString("en-US")} pages`, note: formatUsd(p.priceUsd) })), { value: OTHER, title: "Another amount", note: "We quote above 30,000" }].map(
            (opt) => (
              <label
                key={opt.value}
                className={`plate-corners-xs flex cursor-pointer flex-col px-3.5 py-2.5 transition-colors has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-primary/35 ${
                  choice === opt.value ? "bg-surface-4" : "bg-surface-2 hover:bg-surface-3"
                }`}
              >
                <input
                  type="radio"
                  name="pagesChoice"
                  value={opt.value}
                  checked={choice === opt.value}
                  onChange={() => setChoice(opt.value)}
                  className="sr-only"
                />
                <span className="text-[14px] font-medium text-ink">{opt.title}</span>
                <span className="text-[13px] text-ink-6">{opt.note}</span>
              </label>
            )
          )}
        </div>
        {choice === OTHER && (
          <label className="mt-3 block max-w-[14rem]">
            <span className="sr-only">How many pages</span>
            <input
              type="number"
              min={1}
              inputMode="numeric"
              placeholder="How many pages"
              value={otherPages}
              onChange={(e) => setOtherPages(e.target.value)}
              className={FIELD}
            />
          </label>
        )}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className={LABEL}>Your name</span>
          <input name="name" required maxLength={120} autoComplete="name" className={`${FIELD} mt-1.5`} />
        </label>
        <label className="block">
          <span className={LABEL}>Work email</span>
          <input name="email" type="email" required maxLength={200} autoComplete="email" className={`${FIELD} mt-1.5`} />
        </label>
        <label className="block">
          <span className={LABEL}>Organization</span>
          <input name="organization" required maxLength={160} autoComplete="organization" className={`${FIELD} mt-1.5`} />
        </label>
        <label className="block">
          <span className={LABEL}>PO number</span>
          <input name="poNumber" maxLength={80} placeholder="If you have one" className={`${FIELD} mt-1.5`} />
        </label>
      </div>

      <label className="block">
        <span className={LABEL}>Anything your office needs on the invoice</span>
        <textarea
          name="notes"
          rows={3}
          maxLength={2000}
          placeholder="Billing address, department, tax-exempt status"
          className={`${TEXTAREA} mt-1.5 block`}
        />
      </label>

      <label className="flex items-start gap-3 text-[14px] leading-[1.5] text-ink-3">
        <input type="checkbox" name="vendorForms" className="app-check mt-[2px]" />
        <span>
          We need vendor registration or tax forms.
          <span className={`${HELP} block`}>Tell us which in the box above.</span>
        </span>
      </label>

      {/* Hidden from people; bots fill it in. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {state.kind === "error" && (
        <Notice tone="bad" role="alert">
          {state.message}
        </Notice>
      )}

      <div>
        <button type="submit" disabled={sending} className={`${PRIMARY} ${FOCUS}`}>
          {sending ? "Sending…" : "Ask for an invoice"}
          {sending ? (
            <span className="grid size-[33px] place-items-center">
              <LoaderIcon size={16} className="size-4 animate-spin" />
            </span>
          ) : (
            <ArrowChip />
          )}
        </button>
      </div>
    </form>
  );
}
