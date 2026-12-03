import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Global Tech Atlas",
  description: "Explore technology companies, AI labs, startups, and hiring hubs worldwide on LocaToGo.",
  path: "/",
  noIndex: true,
  follow: true,
});

export default function TechAtlasPage() {
  redirect("/");
}
