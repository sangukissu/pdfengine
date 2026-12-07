"use client";

import type { ComponentType } from "react";
import Link from "next/link";
import { MonitorIcon, MoonIcon, SunIcon, type IconProps } from "@/components/icons";
import { SITE_NAME } from "@/data/site";
import { useThemeChoice, type ThemeChoice } from "@/lib/ui/theme";
import { FOCUS } from "./ui";

export function BrandMark({ size = 30 }: { size?: number }) {
  return (
    <picture aria-hidden="true" className="inline-flex shrink-0 items-center justify-center">
      <source srcSet="/brand/logo-mark-96.webp" type="image/webp" />
      <img
        src="/brand/logo-mark-96.png"
        alt=""
        width={size}
        height={size}
        decoding="async"
        className="block shrink-0 object-contain"
        style={{ width: size, height: size }}
      />
    </picture>
  );
}

export function BrandLogo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className={`touch-target relative inline-flex shrink-0 items-center gap-2 rounded-full ${FOCUS}`} aria-label={`${SITE_NAME} home`}>
      <BrandMark size={30} />
      <span className="text-[16px] font-medium tracking-[-0.03em] text-ink">{SITE_NAME}</span>
    </Link>
  );
}

const THEMES: Array<{ value: ThemeChoice; label: string; icon: ComponentType<IconProps> }> = [
  { value: "system", label: "Match my device", icon: MonitorIcon },
  { value: "light", label: "Light", icon: SunIcon },
  { value: "dark", label: "Dark", icon: MoonIcon },
];

export function ThemeSwitch({ compact = false }: { compact?: boolean }) {
  const [choice, setChoice] = useThemeChoice();
  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className="inline-flex items-center gap-0.5 rounded-full bg-surface-2 p-[3px]"
    >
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
            className={`touch-target relative grid place-items-center rounded-full transition-[background-color,color] duration-150 ${FOCUS} ${
              compact ? "size-7" : "size-8"
            } ${on ? "bg-surface-4 text-ink" : "text-ink-6 hover:text-ink"}`}
          >
            <t.icon size={compact ? 14 : 16} active={on} className={compact ? "size-3.5" : "size-4"} />
          </button>
        );
      })}
    </div>
  );
}
