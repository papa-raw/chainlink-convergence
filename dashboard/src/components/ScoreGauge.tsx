interface ScoreGaugeProps {
  score: number;
  size?: number;
  animated?: boolean;
}

export default function ScoreGauge({
  score,
  size = 160,
  animated = true,
}: ScoreGaugeProps) {
  const radius = (size - 20) / 2;
  const circumference = Math.PI * radius; // half circle
  const progress = (score / 100) * circumference;
  const center = size / 2;

  const color =
    score >= 70
      ? "#22c55e"
      : score >= 40
        ? "#f59e0b"
        : "#ef4444";

  return (
    <div className="flex flex-col items-center gap-2">
      <svg width={size} height={size / 2 + 20} viewBox={`0 0 ${size} ${size / 2 + 20}`}>
        {/* Background arc */}
        <path
          d={`M 10 ${center} A ${radius} ${radius} 0 0 1 ${size - 10} ${center}`}
          fill="none"
          stroke="#1e1e2e"
          strokeWidth="8"
          strokeLinecap="round"
        />
        {/* Score arc */}
        <path
          d={`M 10 ${center} A ${radius} ${radius} 0 0 1 ${size - 10} ${center}`}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${circumference}`}
          strokeDashoffset={circumference - progress}
          style={
            animated
              ? { transition: "stroke-dashoffset 1.2s ease-out, stroke 0.5s ease" }
              : undefined
          }
        />
        {/* Score text */}
        <text
          x={center}
          y={center - 8}
          textAnchor="middle"
          className="font-mono"
          fill={color}
          fontSize="32"
          fontWeight="600"
        >
          {score}
        </text>
        <text
          x={center}
          y={center + 12}
          textAnchor="middle"
          fill="#94a3b8"
          fontSize="12"
        >
          / 100
        </text>
      </svg>
    </div>
  );
}
