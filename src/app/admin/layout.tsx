import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/admin-shell";
import { createPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Workspace Admin",
  description: "Manage LocaToGo directory domains, company listings, jobs, editorial blogs, and analytics.",
  path: "/admin",
  ogCategory: "Workspace Admin",
  noIndex: true,
});

export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <AdminShell>{children}</AdminShell>;
}
