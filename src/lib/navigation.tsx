"use client";

import NextLink from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { forwardRef, useEffect, type ComponentProps } from "react";

// Preserve existing link props while using Next.js navigation.
type LinkProps = Omit<ComponentProps<typeof NextLink>, "href"> & { to: string };
export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link({ to, ...props }, ref) {
  return <NextLink ref={ref} href={to} {...props} />;
});

export function NavLink({ to, end, ...props }: LinkProps & { end?: boolean }) {
  const pathname = usePathname();
  const active = pathname === to || (!end && to !== "/" && pathname.startsWith(`${to}/`));
  return <Link to={to} aria-current={active ? "page" : undefined} {...props} />;
}

export function useLocation() {
  return { pathname: usePathname() };
}

export { useParams };

export function Navigate({ to, replace }: { to: string; replace?: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (replace) router.replace(to);
    else router.push(to);
  }, [router, to, replace]);
  return null;
}
