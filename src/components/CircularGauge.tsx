interface CircularGaugeProps {
  value: number;
  size?: number;
  empty?: boolean;
}

export function CircularGauge({ value, size = 40, empty = false }: CircularGaugeProps) {
  const radius = size / 2 - 4;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(Math.max(value, 0), 100);
  const colorClass = empty
    ? 'text-muted-foreground'
    : clamped >= 50
      ? 'text-success'
      : clamped >= 20
        ? 'text-warning'
        : 'text-destructive';

  return (
    <svg width={size} height={size} className={`shrink-0 ${colorClass}`} aria-label={empty ? 'Нет Sell-In' : `${Math.round(value)}%`}>
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        strokeWidth={4}
        className="stroke-muted"
      />
      {!empty && (
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={4}
          stroke="currentColor"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped / 100)}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      )}
      <text
        x="50%"
        y="54%"
        textAnchor="middle"
        dominantBaseline="middle"
        className="fill-foreground font-mono"
        fontSize={size / 4.2}
      >
        {empty ? '—' : `${Math.round(value)}%`}
      </text>
    </svg>
  );
}
