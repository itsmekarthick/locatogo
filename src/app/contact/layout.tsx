import type { ReactNode } from "react";
import { createPageMetadata } from "@/lib/seo/metadata";

export const metadata = createPageMetadata({
  title: "Contact & Support",
  description:
    "Contact LocaToGo support for help with company profiles, ownership verification claims, directory updates, or partnership inquiries.",
  path: "/contact",
  keywords: ["contact LocaToGo", "LocaToGo support", "claim listing help", "Global Tech Atlas support"],
  ogCategory: "Support",
});

export default function ContactLayout({ children }: { children: ReactNode }) {
  return children;
}
