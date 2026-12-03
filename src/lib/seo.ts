import type { Metadata } from "next";

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.motorhearts.com").replace(/\/+$/, "");

export function pageMetadata(title: string, description: string, path: string, image?: string): Metadata {
  const fullTitle = `${title} — MotorHearts`;
  return {
    title: fullTitle,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: "MotorHearts",
      title: fullTitle,
      description,
      url: path,
      ...(image ? { images: [{ url: image, alt: title }] } : {}),
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title: fullTitle,
      description,
      ...(image ? { images: [image] } : {}),
    },
  };
}
