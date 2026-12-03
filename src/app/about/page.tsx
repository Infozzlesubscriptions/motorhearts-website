import InfoPage from "@/views/InfoPages";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("About MotorHearts", "A publication for people who feel something when the road opens up.", "/about");

export default function AboutPage() {
  return <InfoPage kind="about" />;
}
