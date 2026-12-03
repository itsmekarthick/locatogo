import { MAP_DOT_GAP, MAP_H, MAP_W, WORLD_DOTS_PATH } from "@/lib/landing/map";

/** Topographic dot-matrix world with subtle concentric radar rings and rotating sweep beam. */
export function WorldDots() {
  const cx = MAP_W * 0.56;
  const cy = MAP_H * 0.48;
  return (
    <g>
      <defs>
        <radialGradient id="atlas-radar-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.16" />
          <stop offset="65%" stopColor="var(--accent)" stopOpacity="0.04" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Topographic radar rings */}
      <circle cx={cx} cy={cy} r={120} fill="url(#atlas-radar-glow)" />
      <circle cx={cx} cy={cy} r={72} fill="none" stroke="var(--border-strong)" strokeWidth="0.7" strokeDasharray="2 4" opacity="0.55" />
      <circle cx={cx} cy={cy} r={138} fill="none" stroke="var(--border-strong)" strokeWidth="0.7" strokeDasharray="3 5" opacity="0.4" />
      <circle cx={cx} cy={cy} r={208} fill="none" stroke="var(--border-strong)" strokeWidth="0.6" strokeDasharray="3 6" opacity="0.28" />

      {/* Slow rotating radar sweep */}
      <g style={{ transformOrigin: `${cx}px ${cy}px` }} className="lp-radar-sweep">
        <path
          d={`M ${cx} ${cy} L ${cx} ${cy - 208} A 208 208 0 0 1 ${cx + 147} ${cy - 147} Z`}
          fill="var(--accent)"
          opacity="0.07"
        />
        <line
          x1={cx}
          y1={cy}
          x2={cx}
          y2={cy - 208}
          stroke="var(--accent)"
          strokeWidth="0.9"
          opacity="0.32"
        />
      </g>

      {/* Dot-matrix continents */}
      <path
        d={WORLD_DOTS_PATH}
        fill="none"
        strokeLinecap="round"
        strokeWidth={2.2}
        strokeDasharray={`0 ${MAP_DOT_GAP}`}
        className="stroke-fg-subtle/45"
      />
    </g>
  );
}
