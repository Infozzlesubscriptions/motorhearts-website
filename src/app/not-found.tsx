import NotFound from "@/views/NotFound";

export const metadata = { title: "Page not found — MotorHearts", robots: { index: false, follow: true } };

export default function NotFoundPage() {
  return <NotFound />;
}
