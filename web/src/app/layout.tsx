import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import "./globals.css";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, SITE_URL } from "@/data/site";
import { buildOrganizationSchema, buildWebsiteSchema, serializeJsonLd } from "@/lib/seo/schema";
import { ogImageUrl } from "@/lib/seo/metadata";
import { site } from "@/components/home/content";

/* The default share card: the home page's own headline. Pages with buildSeoMetadata get one for their route. */
const HOME_OG = ogImageUrl("/");

/* Inrond: rounded Inter (OFL, see fonts/inrond-OFL.txt), used across both marketing and app. */
const inrond = localFont({
  src: "./fonts/inrond.woff2",
  variable: "--font-inrond",
  weight: "400 600",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — ${SITE_TAGLINE}`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icons/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/icons/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/favicon-48x48.png", sizes: "48x48", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: [{ url: "/favicon.ico" }],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    images: [
      {
        url: HOME_OG,
        width: 1200,
        height: 630,
        alt: `${SITE_NAME} — ${site.hero.title} ${site.hero.outcome}`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    images: [HOME_OG],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inrond.variable} suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildOrganizationSchema()) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildWebsiteSchema()) }}
        />
      </head>
      <body>
        {children}
        <Script
          async
          src="https://c.ecompin.com/oa.js"
          data-key="oa_pk_OEZH6TtuZEslrUM_fqfnx5RlNZMLPD5w"
          data-collector="https://c.ecompin.com"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
