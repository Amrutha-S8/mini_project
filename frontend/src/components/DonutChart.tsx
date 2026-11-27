import type { ComponentChildren } from "preact";
import { useEffect, useMemo, useState } from "preact/hooks";

export interface AccessBreakdown {
  key: string;
  label: string;
  count: number;
  color: string;
}

interface DonutChartProps {
  data: AccessBreakdown[];
  /** Diameter in reference px. */
  size: number;
  thickness: number;
  class?: string;
  children?: ComponentChildren;
}

/**
 * SVG donut chart with animated arcs, hover/focus highlighting and a tooltip.
 * (Recharts could not be installed offline; this keeps the same data contract: [{ label, count, color }].)
 */
export function DonutChart({ data, size, thickness, class: className = "", children }: DonutChartProps) {
  const [drawn, setDrawn] = useState(false);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const id = requestAnimationFrame(() => setDrawn(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const total = data.reduce((s, d) => s + d.count, 0) || 1;
  const r = 50 - thickness / 2 - 2; // in a 100x100 viewBox
  const c = 2 * Math.PI * r;
  const gap = data.filter((d) => d.count > 0).length > 1 ? 1.4 : 0; // px of circumference between arcs

  const arcs = useMemo(() => {
    let offset = 0;
    return data.map((d) => {
      const len = (d.count / total) * c;
      const arc = { ...d, len: Math.max(0, len - gap), offset: offset + gap / 2 };
      offset += len;
      return arc;
    });
  }, [data, total, c, gap]);

  const active = hover !== null ? arcs[hover] : null;
  const rem = `${size / 16}rem`;

  return (
    <div class={`relative ${className}`} style={{ width: rem, height: rem }}>
      <svg viewBox="0 0 100 100" class="h-full w-full -rotate-90 overflow-visible" role="img" aria-label={data.map((d) => `${d.label} ${d.count}`).join(", ")}>
        <defs>
          <linearGradient id="donut-allowed" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#00D9FF" />
            <stop offset="1" stop-color="#20F5A0" />
          </linearGradient>
          <filter id="donut-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.2" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {/* track */}
        <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(90,150,255,0.14)" stroke-width={thickness} />
        <g filter="url(#donut-glow)">
          {arcs.map((a, i) => (
            <circle
              key={a.key}
              class="donut-arc cursor-pointer outline-none"
              cx="50"
              cy="50"
              r={r}
              fill="none"
              stroke={a.key === "allowed" ? "url(#donut-allowed)" : a.color}
              stroke-width={hover === i ? thickness + 3 : thickness}
              stroke-linecap="butt"
              stroke-dasharray={`${drawn ? a.len : 0} ${c}`}
              stroke-dashoffset={-a.offset}
              opacity={hover === null || hover === i ? 1 : 0.45}
              tabIndex={0}
              aria-label={`${a.label}: ${a.count}`}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
            />
          ))}
        </g>
      </svg>
      <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">{children}</div>
      {active && (
        <div class="menu pop pointer-events-none absolute -top-8 left-1/2 z-20 -translate-x-1/2 -translate-y-full rounded-6 px-8 py-4 text-10 whitespace-nowrap">
          <span class="mr-4 inline-block h-6 w-6 rounded-full" style={{ background: active.color }} />
          {active.label}: <b>{active.count}</b> ({Math.round((active.count / total) * 100)}%)
        </div>
      )}
    </div>
  );
}
