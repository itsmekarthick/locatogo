import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Global Tech Atlas",
  description: "Explore global technology companies, startups, hubs, and active roles on LocaToGo.",
  path: "/",
  noIndex: true,
  follow: true,
});

export default function LandingPage() {
  redirect("/");
}
