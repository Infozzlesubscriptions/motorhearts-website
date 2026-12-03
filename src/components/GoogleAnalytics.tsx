import Script from "next/script";
import { GA_INITIALIZATION, GA_SCRIPT_URL } from "@/lib/analytics";

export default function GoogleAnalytics() {
  // Avoid recording local development traffic. Next's root layout keeps these
  // scripts mounted across client navigation instead of initializing GA twice.
  if (process.env.NODE_ENV !== "production") return null;

  return <>
    <Script id="motorhearts-ga4-init" strategy="afterInteractive">{GA_INITIALIZATION}</Script>
    <Script id="motorhearts-ga4-loader" src={GA_SCRIPT_URL} strategy="afterInteractive" />
  </>;
}
