import InfoPage from "@/views/InfoPages";
import { pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { simplePageSchema } from "@/lib/schema";

export const metadata = pageMetadata("About MotorHearts", "A publication for people who feel something when the road opens up.", "/about");

export default function AboutPage() {
  return <><JsonLd data={simplePageSchema("/about", "About MotorHearts", "A publication for people who feel something when the road opens up.", "AboutPage")} /><InfoPage kind="about" /></>;
}
