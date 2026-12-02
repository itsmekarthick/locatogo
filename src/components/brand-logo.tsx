import { useId } from "react";

export function BrandLogo({
  size = 38,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const bgId = `ltg-bg-${uid}`;
  const glowId = `ltg-glow-${uid}`;
  const rimId = `ltg-rim-${uid}`;
  const orbitId = `ltg-orbit-${uid}`;
  const pinId = `ltg-pin-${uid}`;
  const clipId = `ltg-clip-${uid}`;

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none transition-transform motion-safe:hover:scale-105 ${className}`}
      style={{ width: size, height: size }}
      title="LocaToGo"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        width={size}
        height={size}
        fill="none"
        role="img"
        aria-label="LocaToGo Logo"
        className="w-full h-full drop-shadow-sm"
      >
        <defs>
          <linearGradient id={bgId} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#13203A" />
            <stop offset="55%" stopColor="#0B1324" />
            <stop offset="100%" stopColor="#060B16" />
          </linearGradient>
          <radialGradient
            id={glowId}
            cx="0"
            cy="0"
            r="1"
            gradientUnits="userSpaceOnUse"
            gradientTransform="translate(24 18) rotate(45) scale(30)"
          >
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={rimId} x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.45" />
            <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.28" />
          </linearGradient>
          <linearGradient id={orbitId} x1="10" y1="42" x2="54" y2="24" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.25" />
            <stop offset="50%" stopColor="#7DD3FC" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.35" />
          </linearGradient>
          <linearGradient id={pinId} x1="20" y1="12" x2="44" y2="51" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#7DD3FC" />
            <stop offset="45%" stopColor="#0EA5E9" />
            <stop offset="100%" stopColor="#0284C7" />
          </linearGradient>
          <clipPath id={clipId}>
            <rect x="2" y="2" width="60" height="60" rx="16" />
          </clipPath>
        </defs>

        <g clipPath={`url(#${clipId})`}>
          <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${bgId})`} />
          <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${glowId})`} />
          <ellipse
            cx="32"
            cy="34"
            rx="22"
            ry="8.5"
            transform="rotate(-22 32 34)"
            stroke={`url(#${orbitId})`}
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeDasharray="50.2 60"
          />
          <circle cx="52.4" cy="25.8" r="2.2" fill="#7DD3FC" />
          <circle cx="11.6" cy="42.2" r="1.8" fill="#38BDF8" fillOpacity="0.85" />
        </g>

        <rect x="2.75" y="2.75" width="58.5" height="58.5" rx="15.25" stroke={`url(#${rimId})`} strokeWidth="1.5" />

        <path
          d="M32 51.5C28 46.5 17.5 38 17.5 27.5A14.5 14.5 0 1 1 46.5 27.5C46.5 38 36 46.5 32 51.5Z"
          fill={`url(#${pinId})`}
        />
        <circle cx="32" cy="27" r="7.5" fill="#0B1324" />
        <path d="M36.6 22.4L27.4 25.8L31 28L33.2 31.6L36.6 22.4Z" fill="#FFFFFF" />
      </svg>
    </div>
  );
}
