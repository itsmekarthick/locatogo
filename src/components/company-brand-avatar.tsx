"use client";

import { useState } from "react";
import { getCompanyInitials, getCompanyLogoUrl } from "@/lib/utils/company-brand";

export { getCompanyDomain, getCompanyInitials, getCompanyLogoUrl, isKnownBrand } from "@/lib/utils/company-brand";

export function getCompanyCategoryIcon(title: string): string {
  const t = title.toLowerCase();
  if (t.includes("security") || t.includes("cyber") || t.includes("guard") || t.includes("shield") || t.includes("vault")) return "🛡️";
  if (t.includes("ai") || t.includes("genai") || t.includes("intelligence") || t.includes("neural") || t.includes("deep learning") || t.includes("cognitive") || t.includes("vision")) return "🤖";
  if (t.includes("cloud") || t.includes("devops") || t.includes("infra") || t.includes("node") || t.includes("server") || t.includes("hyper") || t.includes("nexus")) return "☁️";
  if (t.includes("pay") || t.includes("fintech") || t.includes("capital") || t.includes("finance") || t.includes("bank") || t.includes("credit") || t.includes("wallet")) return "💳";
  if (t.includes("health") || t.includes("hospital") || t.includes("clinic") || t.includes("care") || t.includes("bio") || t.includes("pharma") || t.includes("dental") || t.includes("eye")) return "🩺";
  if (t.includes("data") || t.includes("analytics") || t.includes("matrix") || t.includes("lake") || t.includes("spark") || t.includes("stratum") || t.includes("pulse")) return "📊";
  if (t.includes("space") || t.includes("orbit") || t.includes("satellite") || t.includes("geo") || t.includes("aero") || t.includes("quantum")) return "🚀";
  if (t.includes("electric") || t.includes("energy") || t.includes("power") || t.includes("battery") || t.includes("cleantech") || t.includes("solar")) return "⚡";
  if (t.includes("school") || t.includes("academy") || t.includes("education") || t.includes("edtech") || t.includes("learn") || t.includes("college") || t.includes("institute")) return "🎓";
  if (t.includes("robot") || t.includes("hardware") || t.includes("iot") || t.includes("sensor") || t.includes("semiconductor") || t.includes("vanguard") || t.includes("synapse")) return "⚙️";
  if (t.includes("shop") || t.includes("retail") || t.includes("commerce") || t.includes("mart") || t.includes("market") || t.includes("store")) return "🛍️";
  if (t.includes("cafe") || t.includes("coffee") || t.includes("restaurant") || t.includes("food") || t.includes("bake") || t.includes("dine")) return "☕";
  if (t.includes("hotel") || t.includes("stay") || t.includes("resort")) return "🏨";
  return "💻";
}

const BRAND_TONES = [
  "bg-accent-soft text-accent-text",
  "bg-success-soft text-success",
  "bg-info-soft text-info",
  "bg-warning-soft text-warning",
  "bg-surface-3 text-fg-muted",
];

export function CompanyBrandAvatar({
  title,
  website,
  size = 40,
  className = "",
}: {
  title: string;
  website?: string | null;
  size?: number;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = getCompanyLogoUrl(website, title);
  const initials = getCompanyInitials(title);

  // Consistent tint based on the company title
  const hash = title.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const tone = BRAND_TONES[hash % BRAND_TONES.length];
  const showImage = Boolean(src && failedSrc !== src);

  return (
    <div
      style={{ width: size, height: size, minWidth: size, minHeight: size }}
      className={`relative flex items-center justify-center rounded-2xl ${tone} shrink-0 select-none overflow-hidden ${className}`}
    >
      <span style={{ fontSize: size * 0.32 }} className="font-semibold leading-none tracking-wide" aria-hidden="true">
        {initials}
      </span>
      {showImage && (
        <img
          src={src}
          alt={`${title} logo`}
          width={size - 8}
          height={size - 8}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full rounded-[inherit] bg-white p-1.5 object-contain"
          onError={() => setFailedSrc(src)}
        />
      )}
    </div>
  );
}
