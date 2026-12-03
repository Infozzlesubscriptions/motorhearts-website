import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import Providers from "./providers";
import { getSiteContent } from "@/lib/server-content";
import { SITE_URL } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { identitySchema, SITE_DESCRIPTION } from "@/lib/schema";
import GoogleAnalytics from "@/components/GoogleAnalytics";
import "../globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "MotorHearts — Stories for those who live to drive",
  description: SITE_DESCRIPTION,
  appleWebApp: { title: "MotorHearts" },
  icons: { icon: { url: "/favicon.svg?v=apex", type: "image/svg+xml", sizes: "any" } },
};

export const viewport: Viewport = { themeColor: "#111214" };

// Render content into the response rather than sending a browser-only loader.
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: ReactNode }) {
  const initialContent = await getSiteContent();
  return <html lang="en" className="dark">
    <head>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700;800;900&family=Inter:wght@300;400;500;600&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;1,8..60,400&display=swap" rel="stylesheet" />
    </head>
    <body><JsonLd id="motorhearts-identity-schema" data={identitySchema()} /><Providers initialContent={initialContent}>{children}</Providers><GoogleAnalytics /></body>
  </html>;
}
