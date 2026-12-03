"use client";

import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import BrandIcons from "@/components/BrandIcons";
import { ContentProvider, type SiteContent } from "@/lib/ContentContext";

export default function Providers({ children, initialContent }: { children: ReactNode; initialContent: SiteContent }) {
  const [queryClient] = useState(() => new QueryClient());
  return <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <BrandIcons /><Toaster /><Sonner />
      <ContentProvider initialContent={initialContent}>{children}</ContentProvider>
    </TooltipProvider>
  </QueryClientProvider>;
}
