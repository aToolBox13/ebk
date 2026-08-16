import { getTeamColors, getJerseyNumber } from "@/lib/playerJerseys";

interface Props {
  name: string;
  team?: string | null;
  className?: string;
  /** kept for backwards compatibility; no longer used */
  animated?: boolean;
}

/**
 * Circular team badge: primary fill, jersey number centered in number color,
 * tertiary color as the outline stroke.
 */
export function PlayerJersey({ name, team, className }: Props) {
  const colors = getTeamColors(team);
  const num = getJerseyNumber(name);
  const outline = colors.tertiary ?? colors.number;

  const numStr = String(num);
  const numFont = numStr.length >= 2 ? 44 : 54;

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden ${className ?? ""}`}
    >
      <svg
        viewBox="0 0 100 100"
        className="absolute inset-0 h-full w-full"
        preserveAspectRatio="xMidYMid meet"
        aria-label={`${name} badge`}
      >
        <circle
          cx="50"
          cy="50"
          r="42"
          fill={colors.primary}
          stroke={outline}
          strokeWidth="5"
        />
        <text
          x="50"
          y="50"
          textAnchor="middle"
          dominantBaseline="central"
          fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
          fontSize={numFont}
          fontWeight="900"
          fill={colors.number}
        >
          {numStr}
        </text>
      </svg>
    </div>
  );
}
