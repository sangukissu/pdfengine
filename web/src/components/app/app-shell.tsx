"use client";

import { useEffect, useState, type ComponentType } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronLeft,
  FileCheck2,
  FileText,
  Gauge,
  Layers,
  LogOut,
  Monitor,
  Moon,
  RotateCcw,
  Sun,
  Upload,
  X,
} from "lucide-react";
import { authClient } from "@/lib/accounts/client";
import { ThemeSync, useThemeChoice, type ThemeChoice } from "@/lib/ui/theme";
import { SITE_NAME } from "@/data/site";
import {
  DOCK_BAR,
  DOCK_EASE,
  DOCK_FOCUS,
  DOCK_ICON,
  DOCK_ITEM,
  DOCK_TEXT,
  DockSep,
  useDockFaces,
  useDockTooltip,
} from "./dock";
import { UploadProvider, useUpload } from "./upload";
import { FOCUS } from "./ui";

/* The app's frame. A slim bar on top (the name, and the theme), the screen, and the dock at the bottom
 * carrying everything you do: your documents, uploading a new one, your pages, and your account. The
 * screen you're on wears a pill with its name, so nothing needs a hover to say where you are. */

export interface AppUser {
  email: string;
  name: string;
  image?: string | null;
  credits: number;
  owner: boolean;
}

type NavItem = {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string; strokeWidth?: number; "aria-hidden"?: boolean }>;
  match: (path: string) => boolean;
};

const DOCUMENTS: NavItem = {
  href: "/dashboard",
  label: "Documents",
  icon: FileText,
  match: (p) => p === "/dashboard" || p.startsWith("/documents"),
};
const PAGES: NavItem = { href: "/credits", label: "Pages", icon: Layers, match: (p) => p.startsWith("/credits") };
const COSTS: NavItem = { href: "/admin/costs", label: "Costs", icon: Gauge, match: (p) => p.startsWith("/admin") };

function Logo({ href }: { href: string }) {
  return (
    <Link href={href} className={`flex shrink-0 items-center gap-2.5 rounded-full ${FOCUS}`} aria-label={`${SITE_NAME} home`}>
      <span aria-hidden="true" className="grid size-[28px] place-items-center rounded-[9px] bg-ink text-surface">
        <FileCheck2 className="size-[16px]" strokeWidth={2} />
      </span>
      <span className="text-[16px] font-medium tracking-[-0.03em] text-ink">{SITE_NAME}</span>
    </Link>
  );
}

const THEMES: Array<{ value: ThemeChoice; label: string; icon: ComponentType<{ className?: string }> }> = [
  { value: "system", label: "Match my device", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

function ThemeSwitch() {
  const [choice, setChoice] = useThemeChoice();
  return (
    <div role="radiogroup" aria-label="Theme" className="inline-flex items-center gap-0.5 rounded-full bg-surface-2 p-[3px]">
      {THEMES.map((t) => {
        const on = choice === t.value;
        return (
          <button
            key={t.value}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={t.label}
            title={t.label}
            onClick={() => setChoice(t.value)}
            className={`grid size-8 place-items-center rounded-full transition-[background-color,color] duration-150 ${FOCUS} ${
              on ? "bg-surface-4 text-ink" : "text-ink-6 hover:text-ink"
            }`}
          >
            <t.icon className="size-4" aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}

function Avatar({ user, size = 28 }: { user: AppUser; size?: number }) {
  const initial = (user.name || user.email).trim().charAt(0).toUpperCase();
  if (user.image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={user.image} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 place-items-center rounded-full bg-white/[0.16] text-[12.5px] font-medium text-white"
      style={{ width: size, height: size }}
    >
      {initial}
    </span>
  );
}

function DockLink({
  item,
  active,
  hint,
  labelled,
}: {
  item: NavItem;
  active: boolean;
  hint?: string;
  labelled: ReturnType<typeof useDockTooltip>["labelled"];
}) {
  const Icon = item.icon;
  const name = hint ? `${item.label} · ${hint}` : item.label;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      {...(active ? { "aria-label": name } : labelled(name))}
      className={`relative flex h-[38px] shrink-0 items-center rounded-full px-[10px] transition-[background-color,color,scale] duration-300 active:scale-95 ${DOCK_FOCUS} ${
        active ? "bg-white/[0.14] text-white" : "text-white/60 hover:bg-white/[0.09] hover:text-white"
      }`}
    >
      <Icon className={DOCK_ICON} strokeWidth={1.8} aria-hidden />
      <span
        aria-hidden="true"
        className="grid transition-[grid-template-columns,opacity] duration-[420ms] motion-reduce:transition-none"
        style={{ gridTemplateColumns: active ? "1fr" : "0fr", opacity: active ? 1 : 0, transitionTimingFunction: DOCK_EASE }}
      >
        <span className="overflow-hidden whitespace-nowrap">
          <span className="block pl-2 pr-1 text-[13.5px] font-medium">
            {item.label}
            {hint && <span className="text-white/55"> · {hint}</span>}
          </span>
        </span>
      </span>
    </Link>
  );
}

type Face = "nav" | "account" | "upload";

function AppDock({ user }: { user: AppUser }) {
  const path = usePathname() ?? "/dashboard";
  const router = useRouter();
  const upload = useUpload();
  const { rootRef, labelled, leave, tooltip } = useDockTooltip();
  const { face, show, faceRef, faceClass, barStyle } = useDockFaces<Face>("nav");
  const [leaving, setLeaving] = useState(false);

  const uploading = upload.state.phase !== "idle";

  // The upload face shows while a PDF is on its way; a new screen, Escape or a press elsewhere closes the account face.
  useEffect(() => {
    if (uploading) show("upload");
    else if (face === "upload") show("nav");
  }, [uploading]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (face === "account") show("nav");
  }, [path]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (face !== "account") return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && show("nav");
    const onDown = (e: PointerEvent) => !rootRef.current?.contains(e.target as Node) && show("nav");
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [face, show, rootRef]);

  const go = (next: Face) => {
    leave();
    show(next);
  };

  const signOut = async () => {
    setLeaving(true);
    await authClient.signOut();
    router.replace("/");
    router.refresh();
  };

  const pagesHint = `${user.credits} left`;
  const s = upload.state;

  return (
    <nav
      aria-label="App"
      className="pointer-events-none fixed inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-40 flex justify-center px-3"
    >
      <div ref={rootRef} className="pointer-events-auto relative" onPointerLeave={leave}>
        {tooltip}
        <div className={DOCK_BAR} style={barStyle}>
          {/* The screens */}
          <div ref={faceRef("nav")} inert={face !== "nav"} className={faceClass("nav", "left")}>
            <div className="flex items-center gap-0.5">
              <DockLink item={DOCUMENTS} active={DOCUMENTS.match(path)} labelled={labelled} />
              <DockLink item={PAGES} active={PAGES.match(path)} hint={pagesHint} labelled={labelled} />
              {user.owner && <DockLink item={COSTS} active={COSTS.match(path)} labelled={labelled} />}
            </div>
            <DockSep />
            <button type="button" onClick={upload.pick} className={DOCK_ITEM} {...labelled("Upload a PDF")}>
              <Upload className={DOCK_ICON} strokeWidth={1.8} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => go("account")}
              aria-haspopup="true"
              aria-expanded={face === "account"}
              className={DOCK_ITEM}
              {...labelled("Account")}
            >
              <Avatar user={user} />
            </button>
          </div>

          {/* The account */}
          <div ref={faceRef("account")} inert={face !== "account"} className={faceClass("account", "right")}>
            <button type="button" onClick={() => go("nav")} className={DOCK_ITEM} aria-label="Back">
              <ChevronLeft className={DOCK_ICON} strokeWidth={1.8} aria-hidden="true" />
            </button>
            <DockSep />
            <span className="flex min-w-0 max-w-[52vw] items-center gap-2.5 pl-1.5 pr-2 sm:max-w-[320px]">
              <Avatar user={user} size={26} />
              <span className="flex min-w-0 flex-col leading-tight">
                <span className="truncate text-[13px] font-medium text-white">{user.email}</span>
                <span className="truncate text-[11.5px] text-white/60">{user.credits} pages left</span>
              </span>
            </span>
            <DockSep />
            <button type="button" onClick={signOut} disabled={leaving} className={DOCK_TEXT}>
              <LogOut className="size-4 text-white/60" strokeWidth={1.8} aria-hidden="true" />
              {leaving ? "Signing out…" : "Sign out"}
            </button>
          </div>

          {/* An upload on its way */}
          <div ref={faceRef("upload")} inert={face !== "upload"} className={faceClass("upload", "right")}>
            <div role="status" aria-live="polite" className="flex min-w-0 items-center gap-3 pl-2 pr-1">
              <span className="grid size-[38px] shrink-0 place-items-center">
                {s.phase === "error" ? (
                  <X className="size-[18px] text-[#ff8a7f]" aria-hidden="true" />
                ) : (
                  <Upload className="size-[18px] text-white/70" aria-hidden="true" />
                )}
              </span>
              <span className="flex min-w-0 max-w-[58vw] flex-col gap-1 sm:max-w-[340px]">
                <span className="truncate text-[13px] font-medium text-white">
                  {s.phase === "uploading" && `Uploading ${s.filename}`}
                  {s.phase === "checking" && `Checking ${s.filename}`}
                  {s.phase === "error" && s.message}
                </span>
                {s.phase !== "error" && (
                  <span className="relative block h-1 w-[min(58vw,240px)] overflow-hidden rounded-full bg-white/[0.12]">
                    {s.phase === "uploading" ? (
                      <span
                        className="absolute inset-y-0 left-0 rounded-full bg-white transition-[width] duration-300"
                        style={{ width: `${Math.max(4, s.pct)}%` }}
                      />
                    ) : (
                      <span className="absolute inset-y-0 left-0 w-2/5 rounded-full bg-white [animation:app-indeterminate_1.4s_ease-in-out_infinite] motion-reduce:w-full motion-reduce:opacity-50" />
                    )}
                  </span>
                )}
              </span>
            </div>
            {s.phase === "error" && (
              <>
                <DockSep />
                <button type="button" onClick={upload.pick} className={DOCK_TEXT}>
                  <RotateCcw className="size-4 text-white/60" strokeWidth={1.8} aria-hidden="true" />
                  Try another
                </button>
                <button type="button" onClick={upload.dismiss} className={DOCK_ITEM} aria-label="Close">
                  <X className={DOCK_ICON} strokeWidth={1.8} aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}

export function AppShell({ user, children }: { user: AppUser | null; children: React.ReactNode }) {
  const content = (
    <>
      <header className="mx-auto flex h-16 w-full max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-6">
        <Logo href={user ? "/dashboard" : "/"} />
        <ThemeSwitch />
      </header>
      <main id="main-content" tabIndex={-1} className={`flex-1 outline-none ${user ? "pb-36" : "pb-16"}`}>
        {children}
      </main>
      {user && <AppDock user={user} />}
    </>
  );
  return (
    <div className="app-root flex min-h-dvh flex-col">
      <ThemeSync />
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      {user ? <UploadProvider>{content}</UploadProvider> : content}
    </div>
  );
}
