/**
 * The brand colours for code that can't read CSS variables, such as the share-card renderer (next/og draws with its
 * own engine, so var(--brand-500) means nothing there). These are the same values as the --brand-* scale in
 * app/globals.css; change both together.
 */
export const BRAND = {
  50: "#fff4f0",
  100: "#ffe8e1",
  200: "#fed9cd",
  500: "#fc6635",
  600: "#c93403",
  700: "#ab2c03",
} as const;

/** The site's neutrals, as in globals.css (--ink, --ink-5, --surface-2, a hairline). */
export const NEUTRAL = {
  ink: "#232323",
  ink5: "#5e5e5e",
  surface2: "#f4f4f4",
  line: "#e6e6ea",
} as const;
