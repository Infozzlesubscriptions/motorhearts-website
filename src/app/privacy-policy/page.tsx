import InfoPage from "@/views/InfoPages";
import { pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { simplePageSchema } from "@/lib/schema";

export const metadata = pageMetadata("Privacy policy", "How the MotorHearts website handles browser storage and third-party resources.", "/privacy-policy");

export default function PrivacyPolicyPage() {
  return <><JsonLd data={simplePageSchema("/privacy-policy", "Privacy policy", "How the MotorHearts website handles browser storage and third-party resources.")} /><InfoPage kind="privacy" /></>;
}
