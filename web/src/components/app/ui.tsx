import type { ComponentType, ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, Info, Loader2, XCircle } from "lucide-react";

/* The site's pieces, after the plates theme: a white page; sections and cards are grey plates (no border,
 * continuous corners); what sits on a plate is a white card set off by a single 1px hairline — never heavy
 * outer or elevated drop shadows. One ink with every grey drawn from it, type at 500 and under, headings in
 * two tones (statement in ink, aside in grey), and one blue, spent on the action a screen exists for.
 * States are greys, never tinted fills with coloured rings; colour only marks a small part (a dot, an icon). */

export const COLUMN = "mx-auto w-full max-w-[1120px] px-4 sm:px-6";
export const SITE_COLUMN = "mx-auto w-full max-w-[1160px] px-4 sm:px-6";

export const PLATE = "plate-corners bg-surface-2";
export const RAISED = "plate-corners-sm bg-surface shadow-[var(--plate-ring)]";

export const H1_DISPLAY =
  "text-balance text-[clamp(34px,5vw,56px)] font-medium leading-[1.06] tracking-[-0.04em] text-ink";
export const H2_DISPLAY =
  "text-balance text-[clamp(28px,4vw,42px)] font-medium leading-[1.09] tracking-[-0.035em] text-ink";
export const H2 = "text-balance text-[22px] font-medium leading-[1.2] tracking-[-0.025em] text-ink sm:text-[24px]";
export const H3 = "text-[16.5px] font-medium tracking-[-0.015em] text-ink";
export const LEAD = "text-pretty text-[15.5px] leading-[1.6] text-ink-5";
export const BODY = "text-pretty text-[14.5px] leading-[1.6] text-ink-5";
export const SMALL = "text-[13px] leading-[1.5] text-ink-6";
export const EYEBROW = "text-[11.5px] font-medium uppercase tracking-[0.12em] text-ink-6";

export const FOCUS = "outline-none focus-visible:ring-[3px] focus-visible:ring-primary/35";

const PRESS =
  "transition-[background-color,translate,scale,opacity] duration-150 active:translate-y-px active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-50";

/** The one accent: a pressed pill in the site colour, for the action a screen exists for (inset bevel only, no outer drop shadow). */
export const PRIMARY = `group inline-flex h-11 select-none items-center justify-center gap-3 whitespace-nowrap rounded-full border border-[color-mix(in_srgb,var(--primary)_76%,var(--primary-shade))] bg-[color-mix(in_srgb,var(--primary)_92%,var(--primary-shade))] pl-5 pr-[5px] text-[15px] font-medium text-primary-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.22),inset_0_-1px_0_rgba(0,0,0,0.2)] hover:bg-primary ${PRESS} ${FOCUS}`;
export const PRIMARY_SM = `touch-target group relative inline-flex h-9 select-none items-center justify-center gap-2.5 whitespace-nowrap rounded-full border border-[color-mix(in_srgb,var(--primary)_76%,var(--primary-shade))] bg-[color-mix(in_srgb,var(--primary)_92%,var(--primary-shade))] pl-4 pr-1 text-[14px] font-medium text-primary-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.22),inset_0_-1px_0_rgba(0,0,0,0.2)] hover:bg-primary ${PRESS} ${FOCUS}`;
/** The accent pill without an arrow chip, for actions that don't go anywhere (Save, Upload). */
export const PRIMARY_PLAIN_SM = `touch-target group relative inline-flex h-9 select-none items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[color-mix(in_srgb,var(--primary)_76%,var(--primary-shade))] bg-[color-mix(in_srgb,var(--primary)_92%,var(--primary-shade))] px-4 text-[14px] font-medium text-primary-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.22),inset_0_-1px_0_rgba(0,0,0,0.2)] hover:bg-primary ${PRESS} ${FOCUS}`;

export function ArrowChip({
  small = false,
  icon: Icon = ArrowRight,
}: {
  small?: boolean;
  icon?: ComponentType<{ className?: string; strokeWidth?: number; "aria-hidden"?: boolean }>;
}) {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full bg-primary-foreground text-primary ${small ? "size-7" : "size-[33px]"}`}
    >
      <Icon
        aria-hidden
        className={`transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none ${small ? "size-3.5" : "size-4"}`}
        strokeWidth={2}
      />
    </span>
  );
}

/** Every other button: flat grey, no border. */
export const SECONDARY = `group inline-flex h-11 select-none items-center justify-center gap-2 whitespace-nowrap rounded-full bg-surface-3 px-5 text-[15px] font-medium text-ink hover:bg-surface-4 ${PRESS} ${FOCUS}`;
export const SECONDARY_SM = `touch-target group relative inline-flex h-9 select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-surface-3 px-4 text-[14px] font-medium text-ink hover:bg-surface-4 ${PRESS} ${FOCUS}`;
/** A button standing on a plate: the white card with a 1px hairline, so it reads against the grey. */
export const ON_PLATE = `group inline-flex h-11 select-none items-center justify-center gap-2 whitespace-nowrap rounded-full bg-surface px-5 text-[15px] font-medium text-ink shadow-[0_0_0_1px_rgb(var(--edge-rgb)/0.09)] hover:bg-surface-3 ${PRESS} ${FOCUS}`;
export const ON_PLATE_SM = `touch-target group relative inline-flex h-9 select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-surface px-4 text-[14px] font-medium text-ink shadow-[0_0_0_1px_rgb(var(--edge-rgb)/0.09)] hover:bg-surface-3 ${PRESS} ${FOCUS}`;
/** A quiet text button. */
export const GHOST_SM = `touch-target relative inline-flex h-9 select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[14px] font-medium text-ink-5 hover:bg-surface-3 hover:text-ink ${PRESS} ${FOCUS}`;
/** A round icon button (give it an aria-label). */
export const ICON_BTN = `touch-target relative inline-grid size-9 shrink-0 place-items-center rounded-full text-ink-5 hover:bg-surface-3 hover:text-ink ${PRESS} ${FOCUS}`;
export const ICON_BTN_SM = `touch-target relative inline-grid size-8 shrink-0 place-items-center rounded-full text-ink-6 hover:bg-surface-3 hover:text-ink ${PRESS} ${FOCUS}`;

/** Segmented choices: grey track, the chosen one a white card with a 1px hairline border. */
export const SEGMENTS = "inline-flex items-center gap-0.5 rounded-full bg-surface-3 p-[3px]";
export const SEGMENT = `touch-target relative inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[13.5px] font-medium transition-[background-color,color,border-color] duration-150 ${FOCUS}`;
export const SEGMENT_ON = "border-edge/[0.09] bg-surface text-ink";
export const SEGMENT_OFF = "border-transparent text-ink-5 hover:text-ink";

/** A text field: a grey pill that turns white with a crisp ring while you type in it. */
const FIELD_BASE =
  "w-full bg-surface-3/70 text-ink placeholder:text-ink-7 transition-[background-color,box-shadow] duration-150 hover:bg-surface-3 focus:bg-surface focus:shadow-[0_0_0_1px_rgb(var(--edge-rgb)/0.14),0_0_0_3px_color-mix(in_srgb,var(--primary)_20%,transparent)] outline-none focus-visible:outline-none disabled:opacity-60";
export const FIELD = `h-10 rounded-full px-4 text-[14.5px] ${FIELD_BASE}`;
export const FIELD_SM = `h-9 rounded-full px-3.5 text-[13.5px] ${FIELD_BASE}`;
export const TEXTAREA = `rounded-[16px] px-4 py-2.5 text-[14.5px] leading-[1.55] ${FIELD_BASE}`;
export const SELECT = `app-select h-10 rounded-full pl-4 text-[14.5px] ${FIELD_BASE}`;
export const SELECT_SM = `app-select h-9 rounded-full pl-3.5 text-[13.5px] ${FIELD_BASE}`;
export const LABEL = "block text-[13.5px] font-medium text-ink-3";
export const HELP = "mt-1 text-[12.5px] leading-[1.45] text-ink-6";

export const INLINE_LINK =
  "font-medium text-ink underline decoration-edge/30 decoration-dashed underline-offset-4 transition-colors hover:decoration-edge/70";

/** A quiet link with an arrow: how a section points onward. */
export function MoreLink({
  href,
  children,
  className = "",
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={`touch-target group relative inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[14.5px] font-medium text-ink-4 transition-colors duration-150 hover:bg-edge/[0.05] hover:text-ink ${FOCUS} ${className}`}
    >
      {children}
      <ArrowRight
        className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none"
        aria-hidden="true"
      />
    </Link>
  );
}

/** A sentence in two tones: the statement in ink, the aside in grey. */
export function TwoTone({ title }: { title: readonly [string, string] }) {
  return (
    <>
      {title[0]} <span className="text-ink-6">{title[1]}</span>
    </>
  );
}

/** A page's title row: the heading in two tones when it has an aside, and at most one control beside it. */
export function PageHeader({
  heading,
  aside,
  action,
  crumb,
}: {
  heading: ReactNode;
  aside?: ReactNode;
  action?: ReactNode;
  crumb?: { href: string; label: string };
}) {
  return (
    <header className="flex flex-col gap-3">
      {crumb && (
        <Link
          href={crumb.href}
          className={`touch-target relative -ml-2 inline-flex w-fit items-center gap-1 rounded-full px-2 py-1 text-[13.5px] text-ink-6 transition-colors hover:text-ink ${FOCUS}`}
        >
          <ArrowRight className="size-3.5 rotate-180" aria-hidden="true" />
          {crumb.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <h1 className="min-w-0 max-w-full text-balance break-words text-[28px] font-medium leading-[1.12] tracking-[-0.035em] text-ink sm:text-[36px]">
          {heading}
          {aside && <span className="text-ink-6"> {aside}</span>}
        </h1>
        {action}
      </div>
    </header>
  );
}

export type Tone = "neutral" | "good" | "warn" | "bad" | "busy";

const DOT: Record<Tone, string> = {
  neutral: "bg-ink-8",
  good: "bg-good",
  warn: "bg-warn",
  bad: "bg-bad",
  busy: "bg-primary",
};

/** A status: grey pill, its colour only on the dot. */
export function StatusPill({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className="inline-flex h-7 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-surface-3 pl-2.5 pr-3 text-[13px] font-medium text-ink-3">
      {tone === "busy" ? (
        <Loader2 className="size-3.5 animate-spin text-primary motion-reduce:animate-none" aria-hidden="true" />
      ) : (
        <span aria-hidden="true" className={`size-2 rounded-full ${DOT[tone]}`} />
      )}
      {children}
    </span>
  );
}

const NOTICE_ICON: Record<Exclude<Tone, "neutral">, ComponentType<{ className?: string }>> = {
  good: CheckCircle2,
  warn: AlertTriangle,
  bad: XCircle,
  busy: Loader2,
};
const NOTICE_COLOR: Record<Exclude<Tone, "neutral">, string> = {
  good: "text-good",
  warn: "text-warn",
  bad: "text-bad",
  busy: "text-primary animate-spin motion-reduce:animate-none",
};

/** A message on a grey plate; colour only on its icon. */
export function Notice({
  tone = "neutral",
  children,
  action,
  role,
}: {
  tone?: Tone;
  children: ReactNode;
  action?: ReactNode;
  role?: "status" | "alert";
}) {
  const Icon = tone === "neutral" ? Info : NOTICE_ICON[tone];
  const color = tone === "neutral" ? "text-ink-6" : NOTICE_COLOR[tone];
  return (
    <div
      role={role ?? (tone === "bad" ? "alert" : "status")}
      className="plate-corners-sm flex flex-wrap items-center gap-x-4 gap-y-3 bg-surface-2 px-4 py-3 sm:px-5"
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <Icon className={`mt-[3px] size-[18px] shrink-0 ${color}`} aria-hidden="true" />
        <div className="min-w-0 flex-1 text-[14.5px] leading-[1.55] text-ink-3">{children}</div>
      </div>
      {action}
    </div>
  );
}

/** Progress: a filled bar when we know how far, a moving sliver when we don't. */
export function ProgressBar({ value, label }: { value?: number | null; label: string }) {
  const known = typeof value === "number" && Number.isFinite(value);
  const pct = known ? Math.max(0, Math.min(1, value)) * 100 : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={known ? Math.round(pct) : undefined}
      className="relative h-2 w-full overflow-clip rounded-full bg-surface-4"
    >
      {known ? (
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out"
          style={{ width: `${Math.max(4, pct)}%` }}
        />
      ) : (
        <div className="absolute inset-y-0 left-0 w-2/5 rounded-full bg-primary [animation:app-indeterminate_1.4s_ease-in-out_infinite] motion-reduce:w-full motion-reduce:opacity-40" />
      )}
    </div>
  );
}
