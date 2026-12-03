import Index from "@/views/Index";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("For the love of the drive", "MotorHearts is a premium automotive publication covering cars, motorcycles, electric bikes, classic cars, performance tuning and trailers.", "/");

export default function HomePage() {
  return <Index />;
}
