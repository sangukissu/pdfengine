"use client";

import { useEffect, useState, type ComponentType } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronLeftIcon,
  FileIcon,
  FilePlusIcon,
  GaugeIcon,
  LayersIcon,
  LogOutIcon,
  type IconProps,
} from "@/components/icons";
import { THEME_SCRIPT, ThemeSync } from "@/lib/ui/theme";
import { authClient } from "@/lib/accounts/client";
import { BrandLogo, ThemeSwitch } from "./brand";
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

/* The app's frame. A slim bar on top (the name, and the theme), the screen, and the dock at the bottom
 * carrying your screens: Documents, Fix PDF (/fix — the single upload & check flow), Pages, and Account.
 * The screen you're on wears a pill with its name, so nothing needs a hover to say where you are. */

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
  icon: ComponentType<IconProps>;
  match: (path: string) => boolean;
};

const DOCUMENTS: NavItem = {
  href: "/dashboard",
  label: "Documents",
  icon: FileIcon,
  match: (p) => p === "/dashboard" || p.startsWith("/documents"),
};
const FIX: NavItem = {
  href: "/fix",
  label: "Fix PDF",
  icon: FilePlusIcon,
  match: (p) => p.startsWith("/fix"),
};
const PAGES: NavItem = { href: "/credits", label: "Pages", icon: LayersIcon, match: (p) => p.startsWith("/credits") };
const COSTS: NavItem = { href: "/admin/costs", label: "Costs", icon: GaugeIcon, match: (p) => p.startsWith("/admin") };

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
      className={`touch-target relative flex h-[38px] shrink-0 items-center rounded-full px-[10px] transition-[background-color,color,scale] duration-300 active:scale-95 ${DOCK_FOCUS} ${
        active ? "bg-white/[0.14] text-white" : "text-white/60 hover:bg-white/[0.09] hover:text-white"
      }`}
    >
      <Icon size={18} active={active} className={DOCK_ICON} />
      <span
        aria-hidden="true"
        className="grid transition-[grid-template-columns,opacity] duration-[420ms] motion-reduce:transition-none"
        style={{ gridTemplateColumns: active ? "1fr" : "0fr", opacity: active ? 1 : 0, transitionTimingFunction: DOCK_EASE }}
      >
        <span className="overflow-hidden whitespace-nowrap">
          <span className="block pl-2 pr-1 text-[13.5px] font-medium">
            {item.label}
            {hint && <span className="text-white/75"> · {hint}</span>}
          </span>
        </span>
      </span>
    </Link>
  );
}

type Face = "nav" | "account";

function AppDock({ user }: { user: AppUser }) {
  const path = usePathname() ?? "/dashboard";
  const { rootRef, labelled, leave, tooltip } = useDockTooltip();
  const { face, show, faceRef, faceClass, barStyle } = useDockFaces<Face>("nav");
  const [leaving, setLeaving] = useState(false);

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
    window.location.assign("/");
  };

  const pagesHint = `${user.credits} left`;

  return (
    <nav
      aria-label="App"
      className="pointer-events-none fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 flex justify-center px-3"
    >
      <div ref={rootRef} className="pointer-events-auto relative" onPointerLeave={leave}>
        {tooltip}
        <div className={DOCK_BAR} style={barStyle}>
          {/* The screens */}
          <div ref={faceRef("nav")} inert={face !== "nav"} className={faceClass("nav", "left")}>
            <div className="flex items-center gap-0.5">
              <DockLink item={DOCUMENTS} active={DOCUMENTS.match(path)} labelled={labelled} />
              <DockLink item={FIX} active={FIX.match(path)} labelled={labelled} />
              <DockLink item={PAGES} active={PAGES.match(path)} hint={pagesHint} labelled={labelled} />
              {user.owner && <DockLink item={COSTS} active={COSTS.match(path)} labelled={labelled} />}
            </div>
            <DockSep />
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
              <ChevronLeftIcon size={18} className={DOCK_ICON} />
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
              <LogOutIcon size={16} className="size-4 text-white/60" />
              {leaving ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
}

export function AppShell({ user, children }: { user: AppUser | null; children: React.ReactNode }) {
  return (
    <div className="app-root flex min-h-dvh flex-col">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      {user && (
        <>
          <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
          <ThemeSync />
          <header className="mx-auto flex h-16 w-full max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-6">
            <BrandLogo href="/dashboard" />
            <ThemeSwitch />
          </header>
        </>
      )}
      <main id="main-content" tabIndex={-1} className={`flex-1 outline-none ${user ? "pb-28 sm:pb-32" : ""}`}>
        {children}
      </main>
      {user && <AppDock user={user} />}
    </div>
  );
}
