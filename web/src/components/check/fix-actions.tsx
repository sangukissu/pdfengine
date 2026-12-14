import Link from "next/link";
import { LoaderIcon } from "@/components/icons";
import { ArrowChip, GHOST_SM, INLINE_LINK, PRIMARY, ProgressBar, RAISED } from "@/components/app/ui";
import { FREE_TRIAL_PAGES, formatUsd, recommendedPackForPages, type PackCode } from "@/data/plans";
import type { BrowserCheckResult } from "@/lib/a11y/browser-check";
import type { PendingChoice } from "@/lib/a11y/pending-file";
import { choicePages, plural, RangeAndAck } from "./check-report";

export type ActionStage =
  | { kind: "ready" }
  | { kind: "paying" }
  | { kind: "awaiting_payment"; late: boolean }
  | { kind: "uploading"; pct: number }
  | { kind: "preparing" }
  | { kind: "redirecting" };

const progressLabels = {
  paying: "Opening checkout…",
  awaiting_payment: "Confirming payment…",
  preparing: "Preparing your PDF…",
  redirecting: "Opening your document…",
};

type Props = {
  stage: ActionStage;
  result: BrowserCheckResult;
  choice: PendingChoice;
  balance: number;
  freeTrial: boolean;
  onChange: (choice: PendingChoice) => void;
  onFix: (trial: boolean) => void;
  onBuy: (pack: PackCode) => void;
  onRetryPayment: () => void;
};

function Progress({ stage, onRetryPayment }: {
  stage: Exclude<ActionStage, { kind: "ready" }>;
  onRetryPayment: () => void;
}) {
  return (
    <div aria-live="polite" className="grid justify-items-start gap-3 text-[14px] text-ink-5">
      {stage.kind === "awaiting_payment" && stage.late ? (
        <>
          <p>We’re still waiting for payment confirmation.</p>
          <button type="button" onClick={onRetryPayment} className={GHOST_SM}>Check again</button>
        </>
      ) : stage.kind === "uploading" ? (
        <>
          <p className="font-medium text-ink">Uploading your PDF · {stage.pct}%</p>
          <div className="w-full"><ProgressBar value={stage.pct / 100} label="Upload progress" /></div>
          <p>Keep this page open.</p>
        </>
      ) : (
        <p className="flex items-center gap-2 font-medium text-ink">
          <LoaderIcon size={16} className="animate-spin motion-reduce:animate-none" />
          {progressLabels[stage.kind]}
        </p>
      )}
    </div>
  );
}

export function FixActions(props: Props) {
  const { result, choice, balance, freeTrial, stage, onChange, onBuy, onFix } = props;
  const pages = choicePages(result, choice);
  const covered = pages > 0 && balance >= pages;
  const trial = !covered && freeTrial && result.pageCount <= FREE_TRIAL_PAGES && pages === result.pageCount;
  const buy = !covered && !trial;
  const pack = recommendedPackForPages(pages, balance);
  const needsPermission = result.ownerRestricted && !choice.ownerAck;
  const inRange = (page: number) => page >= choice.start && page <= choice.end;
  const suspect = result.suspectTextPages?.filter(inRange) ?? [];
  const scan = result.pagesWithoutText?.some(inRange);

  return (
    <aside aria-label="Next step" className={`${RAISED} min-w-0 p-4 sm:p-6 lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1`}>
      {stage.kind !== "ready" ? <Progress stage={stage} onRetryPayment={props.onRetryPayment} /> : (
        <div className="grid gap-3">
          <RangeAndAck result={result} choice={choice} onChange={onChange} />
          {pages > 0 && (
            <>
              {buy ? (
                <div>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
                    <h2 className="text-[17px] font-medium text-ink">
                      {pack.name} · {plural(pack.pages, "page")}
                    </h2>
                    <Link href="/credits" className={`touch-target relative text-[13px] ${INLINE_LINK}`}>Compare packs</Link>
                  </div>
                  <p className="mt-1 text-[14px] leading-[1.5] text-ink-5">
                    {pages} for this fix · {plural(balance + pack.pages - pages, "page")} left
                  </p>
                  {freeTrial && balance === 0 && (
                    <p className="mt-1 text-[13px] text-ink-6">Your free fix covers one PDF up to {FREE_TRIAL_PAGES} pages.</p>
                  )}
                </div>
              ) : (
                <p className="text-[14px] text-ink-4">
                  {trial ? "No card or credits needed." : `Uses ${pages} of ${plural(balance, "page credit")}.`}
                </p>
              )}

              {(suspect.length > 0 || scan) && (
                <p id="scan-guidance" role="note" className="text-[14px] leading-[1.5] text-ink-3">
                  {suspect.length > 0
                    ? <strong>Some words look garbled on {suspect.length === 1 ? "page" : "pages"} {suspect.slice(0, 5).join(", ")}{suspect.length > 5 ? " and more" : ""}. </strong>
                    : <strong>Check the original scan. </strong>}
                  If you can’t read the original at high zoom, choose a clearer PDF. Text recognition can miss faded or missing letters.
                </p>
              )}
              <button
                type="button"
                aria-describedby={suspect.length > 0 || scan ? "scan-guidance" : undefined}
                onClick={() => buy ? onBuy(pack.code) : onFix(trial)}
                disabled={needsPermission}
                className={`${PRIMARY} h-auto! min-h-11 w-full justify-between! whitespace-normal! py-1 text-left`}
              >
                {buy ? `Buy & fix for ${formatUsd(pack.priceUsd)}` : `Fix ${plural(pages, "page")}${trial ? " free" : ""}`}
                <ArrowChip />
              </button>
              <p className="text-pretty text-[13px] leading-[1.5] text-ink-6">
                {trial ? "Keep your free fix if this PDF passes or can’t be fixed."
                  : "If it already passes, you keep all your credits."}
              </p>
            </>
          )}
        </div>
      )}
    </aside>
  );
}
