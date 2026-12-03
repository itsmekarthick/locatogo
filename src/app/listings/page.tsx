import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Explore Tech Directory",
  description: "Browse verified technology companies, startups, and hubs on LocaToGo.",
  path: "/",
  noIndex: true,
  follow: true,
});

export default function ListingsPage() {
  redirect("/");
}
