import InfoPage from "@/views/InfoPages";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("Privacy policy", "How the MotorHearts website handles browser storage and third-party resources.", "/privacy-policy");

export default function PrivacyPolicyPage() {
  return <InfoPage kind="privacy" />;
}
