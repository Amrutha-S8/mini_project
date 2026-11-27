/**
 * SVG charts for the Analytics page. Drawn in real pixels (measured with ResizeObserver) so text stays crisp.
 * Every mark is a value from /api/analytics; data-* attributes expose the numbers to the browser test.
 */
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { AnalyticsBucket, AnalyticsDto, AttemptCounts, SecurityRange } from "../api/types";
import { bucketLabel, bucketTitle, labelIndexes, monotonePath, niceScale, SERIES } from "./logic";

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.floor(e.contentRect.width), h: Math.floor(e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/** px per rem, so chart padding follows the page's scaling */
function rem(): number {
  return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
}

function Tooltip({ x, y, w, children }: { x: number; y: number; w: number; children: ComponentChildren }) {
  const width = 10.5 * rem();
  const left = Math.min(Math.max(4, x + 12), w - width - 4);
  return (
    <div class="an-tip pointer-events-none absolute z-10 rounded-8 px-10 py-7 text-10" style={{ left: `${left}px`, top: `${Math.max(0, y - 10)}px`, width: `${width}px` }} role="status">
      {children}
    </div>
  );
}

function TipRow({ color, label, value }: { color: string; label: string; value: number }) {
  return (
    <div class="flex items-center gap-6 leading-relaxed">
      <span class="h-7 w-7 shrink-0 rounded-full" style={{ background: color }} />
      <span class="flex-1 text-(color:--text-muted)">{label}</span>
      <span class="font-semibold tabular-nums">{value}</span>
    </div>
  );
}

const TREND_LINES = ["authorized", "denied", "hold"] as const;

/* ------------------------------------------------------------------ activity trend */

export function TrendChart({ data, range }: { data: AnalyticsDto; range: SecurityRange }) {
  const [ref, { w, h }] = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const b = data.trend;
  const u = rem();
  const pad = { l: 1.75 * u, r: 0.75 * u, t: 0.75 * u, b: 1.4 * u };
  const iw = Math.max(1, w - pad.l - pad.r), ih = Math.max(1, h - pad.t - pad.b);
  const denied = (x: AttemptCounts) => x.denied + x.suspicious; // red line: every DENY
  const scale = niceScale(Math.max(...b.map((x) => x.total)));
  const X = (i: number) => pad.l + (b.length === 1 ? iw / 2 : (i * iw) / (b.length - 1));
  const Y = (v: number) => pad.t + ih - (v / scale.max) * ih;
  const pts = (f: (x: AnalyticsBucket) => number) => b.map((x, i) => ({ x: X(i), y: Y(f(x)) }));
  const totalPath = monotonePath(pts((x) => x.total));
  const area = b.length > 1 ? `${totalPath} L${X(b.length - 1)},${Y(0)} L${X(0)},${Y(0)} Z` : "";
  const labels = labelIndexes(b.length, Math.max(2, Math.floor(iw / (3.4 * u))));
  const hv = hover !== null ? b[hover] : null;

  return (
    <div ref={ref} class="relative h-full w-full" data-testid="trend-chart" onMouseLeave={() => setHover(null)}>
      {w > 0 && (
        <svg width={w} height={h} class="block overflow-visible" role="img"
          aria-label={`Access attempts per ${data.bucket}: ${b.map((x) => x.total).join(", ")}`}>
          <defs>
            <linearGradient id="an-area" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stop-color="#00d9ff" stop-opacity="0.35" />
              <stop offset="1" stop-color="#00d9ff" stop-opacity="0" />
            </linearGradient>
            <filter id="an-glow" x="-10%" y="-30%" width="120%" height="160%">
              <feGaussianBlur stdDeviation="2" result="g" />
              <feMerge><feMergeNode in="g" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          {scale.ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={w - pad.r} y1={Y(t)} y2={Y(t)} class="an-grid-line" />
              <text x={pad.l - 0.4 * u} y={Y(t)} class="an-axis" text-anchor="end" dominant-baseline="middle">{t}</text>
            </g>
          ))}
          {labels.map((i) => (
            <text key={i} x={X(i)} y={h - 0.35 * u} class="an-axis" text-anchor={i === 0 && b.length > 1 ? "start" : i === b.length - 1 && b.length > 1 ? "end" : "middle"}>
              {bucketLabel(b[i].start, data.bucket, range)}
            </text>
          ))}
          {area && <path d={area} fill="url(#an-area)" />}
          {TREND_LINES.map((k) => (
            <path key={k} d={monotonePath(pts(k === "denied" ? denied : (x) => x[k]))} fill="none" stroke={SERIES[k].color}
              stroke-width={1.4} stroke-opacity={0.85} stroke-dasharray={k === "hold" ? "4 3" : undefined} />
          ))}
          <path d={totalPath} fill="none" stroke={SERIES.total.color} stroke-width={2.4} filter="url(#an-glow)" />
          {b.map((x, i) => (
            <circle key={i} cx={X(i)} cy={Y(x.total)} r={hover === i ? 4.5 : x.total ? 3 : 1.6} class="an-dot" data-bucket-total={x.total}
              fill={hover === i ? "#fff" : SERIES.total.color} />
          ))}
          {hover !== null && <line x1={X(hover)} x2={X(hover)} y1={pad.t} y2={pad.t + ih} class="an-cursor" />}
          {b.map((_, i) => {
            const half = b.length > 1 ? iw / (b.length - 1) / 2 : iw / 2;
            return <rect key={i} x={X(i) - half} y={pad.t} width={half * 2} height={ih} fill="transparent" onMouseEnter={() => setHover(i)} data-bucket={i} />;
          })}
        </svg>
      )}
      {hv && hover !== null && (
        <Tooltip x={X(hover)} y={Y(hv.total)} w={w}>
          <div class="mb-4 font-semibold">{bucketTitle(hv, data.bucket)}</div>
          <TipRow color={SERIES.total.color} label="Total attempts" value={hv.total} />
          <TipRow color={SERIES.authorized.color} label="Allowed" value={hv.authorized} />
          <TipRow color={SERIES.denied.color} label="Denied (registered)" value={hv.denied} />
          <TipRow color={SERIES.suspicious.color} label="Denied (unknown face)" value={hv.suspicious} />
          <TipRow color={SERIES.hold.color} label="On hold" value={hv.hold} />
        </Tooltip>
      )}
    </div>
  );
}

export function TrendLegend() {
  const items = [
    [SERIES.total.color, "Total", false],
    [SERIES.authorized.color, "Allowed", false],
    [SERIES.denied.color, "Denied", false],
    [SERIES.hold.color, "On hold", true],
  ] as const;
  return (
    <div class="flex flex-wrap items-center gap-x-12 gap-y-2 text-10 text-(color:--text-muted)">
      {items.map(([c, l, dashed]) => (
        <span key={l} class="inline-flex items-center gap-5">
          <span class="inline-block h-2 w-14 rounded-full" style={{ background: dashed ? `repeating-linear-gradient(90deg, ${c} 0 4px, transparent 4px 7px)` : c }} />
          {l}
        </span>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ stacked bars (time of day, suspicious) */

const STACK = ["authorized", "denied", "suspicious", "hold"] as const;

export function HourBars({ data }: { data: AnalyticsDto }) {
  const [ref, { w, h }] = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const hrs = data.by_hour;
  const u = rem();
  const pad = { l: 1.5 * u, r: 0.25 * u, t: 0.5 * u, b: 1.3 * u };
  const iw = Math.max(1, w - pad.l - pad.r), ih = Math.max(1, h - pad.t - pad.b);
  const scale = niceScale(Math.max(...hrs.map((x) => x.total)), 3);
  const slot = iw / 24, bw = Math.max(2, slot * 0.62);
  const Y = (v: number) => pad.t + ih - (v / scale.max) * ih;
  const hv = hover !== null ? hrs[hover] : null;
  return (
    <div ref={ref} class="relative h-full w-full" data-testid="hour-chart" onMouseLeave={() => setHover(null)}>
      {w > 0 && (
        <svg width={w} height={h} class="block" role="img" aria-label={`Attempts by hour of day: ${hrs.map((x) => `${x.hour}:00 ${x.total}`).join(", ")}`}>
          {scale.ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={w - pad.r} y1={Y(t)} y2={Y(t)} class="an-grid-line" />
              <text x={pad.l - 0.35 * u} y={Y(t)} class="an-axis" text-anchor="end" dominant-baseline="middle">{t}</text>
            </g>
          ))}
          {hrs.map((x, i) => {
            let acc = 0;
            const cx = pad.l + slot * i + (slot - bw) / 2;
            return (
              <g key={i} data-hour={x.hour} data-total={x.total} opacity={hover === null || hover === i ? 1 : 0.5}>
                {STACK.map((k) => {
                  if (!x[k]) return null;
                  const y0 = Y(acc), y1 = Y(acc + x[k]);
                  acc += x[k];
                  return <rect key={k} x={cx} y={y1} width={bw} height={Math.max(0.5, y0 - y1)} rx={1} fill={SERIES[k].color} />;
                })}
                <rect x={pad.l + slot * i} y={pad.t} width={slot} height={ih} fill="transparent" onMouseEnter={() => setHover(i)} />
              </g>
            );
          })}
          {[0, 6, 12, 18, 23].map((hh) => (
            <text key={hh} x={pad.l + slot * hh + slot / 2} y={h - 0.3 * u} class="an-axis" text-anchor="middle">{String(hh).padStart(2, "0")}</text>
          ))}
        </svg>
      )}
      {hv && hover !== null && (
        <Tooltip x={pad.l + slot * hover} y={Y(hv.total)} w={w}>
          <div class="mb-4 font-semibold">{String(hv.hour).padStart(2, "0")}:00–{String((hv.hour + 1) % 24).padStart(2, "0")}:00</div>
          <TipRow color={SERIES.total.color} label="Attempts" value={hv.total} />
          {STACK.map((k) => <TipRow key={k} color={SERIES[k].color} label={SERIES[k].label} value={hv[k]} />)}
        </Tooltip>
      )}
    </div>
  );
}

export function SuspiciousChart({ data, range }: { data: AnalyticsDto; range: SecurityRange }) {
  const [ref, { w, h }] = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const b = data.trend;
  const u = rem();
  const pad = { l: 1.5 * u, r: 0.25 * u, t: 0.6 * u, b: 1.3 * u };
  const iw = Math.max(1, w - pad.l - pad.r), ih = Math.max(1, h - pad.t - pad.b);
  const scale = niceScale(Math.max(...b.map((x) => Math.max(x.suspicious, x.alerts))), 3);
  const slot = iw / b.length, bw = Math.max(2, Math.min(slot * 0.6, 1.2 * u));
  const Y = (v: number) => pad.t + ih - (v / scale.max) * ih;
  const labels = labelIndexes(b.length, Math.max(2, Math.floor(iw / (3.2 * u))));
  const hv = hover !== null ? b[hover] : null;
  return (
    <div ref={ref} class="relative h-full w-full" data-testid="suspicious-chart" onMouseLeave={() => setHover(null)}>
      {w > 0 && (
        <svg width={w} height={h} class="block" role="img" aria-label={`Suspicious attempts per ${data.bucket}: ${b.map((x) => x.suspicious).join(", ")}`}>
          {scale.ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={w - pad.r} y1={Y(t)} y2={Y(t)} class="an-grid-line" />
              <text x={pad.l - 0.35 * u} y={Y(t)} class="an-axis" text-anchor="end" dominant-baseline="middle">{t}</text>
            </g>
          ))}
          {b.map((x, i) => {
            const cx = pad.l + slot * i + slot / 2;
            return (
              <g key={i} data-suspicious={x.suspicious} data-alerts={x.alerts} opacity={hover === null || hover === i ? 1 : 0.5}>
                {x.suspicious > 0 && <rect x={cx - bw / 2} y={Y(x.suspicious)} width={bw} height={Y(0) - Y(x.suspicious)} rx={1.5} fill={SERIES.suspicious.color} class="an-bar-glow" />}
                {x.alerts > 0 && (
                  <path d={`M${cx},${Y(x.alerts) - 4} l4,4 l-4,4 l-4,-4 z`} fill={x.alerts_high ? "#ff3d5e" : "#ffb020"} stroke="#fff" stroke-width="0.6" />
                )}
                <rect x={pad.l + slot * i} y={pad.t} width={slot} height={ih} fill="transparent" onMouseEnter={() => setHover(i)} />
              </g>
            );
          })}
          {labels.map((i) => (
            <text key={i} x={i === 0 && b.length > 2 ? pad.l : i === b.length - 1 && b.length > 2 ? w - pad.r : pad.l + slot * i + slot / 2} y={h - 0.3 * u} class="an-axis"
              text-anchor={i === 0 && b.length > 2 ? "start" : i === b.length - 1 && b.length > 2 ? "end" : "middle"}>{bucketLabel(b[i].start, data.bucket, range)}</text>
          ))}
        </svg>
      )}
      {hv && hover !== null && (
        <Tooltip x={pad.l + slot * hover} y={Y(Math.max(hv.suspicious, hv.alerts))} w={w}>
          <div class="mb-4 font-semibold">{bucketTitle(hv, data.bucket)}</div>
          <TipRow color={SERIES.suspicious.color} label="Unknown faces denied" value={hv.suspicious} />
          <TipRow color="#ff3d5e" label="High alerts" value={hv.alerts_high} />
          <TipRow color="#ffb020" label="Other alerts" value={hv.alerts - hv.alerts_high} />
        </Tooltip>
      )}
    </div>
  );
}
