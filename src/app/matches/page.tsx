import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Job Matches",
  description: "View personalized technology job matches on your LocaToGo dashboard.",
  path: "/dashboard?view=matches",
  noIndex: true,
});

// Matches now live inside the dashboard; this keeps old links and bookmarks working.
export default function MatchesPage() {
  redirect("/dashboard?view=matches");
}
