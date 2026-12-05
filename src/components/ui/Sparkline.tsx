// Línea mínima de tendencia (estilo Bolsa): sin ejes, el último punto marcado.
export function Sparkline({
  values,
  color,
  width = 64,
  height = 26,
}: {
  values: number[];
  color: string;
  width?: number;
  height?: number;
}) {
  if (values.length < 2) return null;
  const pad = 3;
  const min = Math.min(...values);
  const span = Math.max(...values) - min;
  const points = values.map((v, i) => [
    pad + (i / (values.length - 1)) * (width - pad * 2),
    span ? height - pad - ((v - min) / span) * (height - pad * 2) : height / 2,
  ]);
  const [lastX, lastY] = points.at(-1)!;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden>
      <polyline
        points={points.map((p) => p.join(',')).join(' ')}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={lastX} cy={lastY} r={2.75} fill={color} />
    </svg>
  );
}
