"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils/cn";

/**
 * Progressive cover photo layer that fades in when loaded and unmounts silently on 404/error
 * so the underlying gradient mesh remains visible without broken image artifacts.
 */
export function CompanyCoverImage({
  src,
  alt,
  className,
  scrimClassName,
  eager = false,
}: {
  src: string;
  alt: string;
  className?: string;
  scrimClassName?: string;
  eager?: boolean;
}) {
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) return null;
  const loaded = loadedSrc === src;

  return (
    <>
      <Image
        key={src}
        src={src}
        alt={alt}
        fill
        unoptimized
        priority={eager}
        sizes="(min-width: 1280px) 1216px, 100vw"
        onLoad={() => setLoadedSrc(src)}
        onError={() => setFailedSrc(src)}
        className={cn(
          "object-cover transition-opacity duration-300",
          loaded ? "opacity-100" : "opacity-0",
          className,
        )}
      />
      {loaded && scrimClassName && <div aria-hidden="true" className={cn("pointer-events-none absolute inset-0", scrimClassName)} />}
    </>
  );
}
