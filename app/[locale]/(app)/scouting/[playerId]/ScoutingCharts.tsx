"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";

// Single-series charts for an observed player, in the app's accent color
// (one series, so no legend — the section title names it). Marks: 2px
// lines, 8px dots with a surface ring, hairline grid; hover shows values.

function fmt(value: number, locale: string) {
  return value.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

export interface RadarAxis {
  key: string;
  label: string;
  value: number;
  count: number;
}

const R_SIZE = 300;
const R_CENTER = R_SIZE / 2;
const R_RADIUS = 92;

// Average per area (or per criterion) on a 1–5 scale. Needs 3+ axes.
export function ScoutingRadar({ axes }: { axes: RadarAxis[] }) {
  const t = useTranslations("dashboard");
  const locale = useLocale();
  const [hover, setHover] = useState<number | null>(null);
  if (axes.length < 3) return null;

  const angle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / axes.length;
  const point = (i: number, value: number) => {
    const r = (value / 5) * R_RADIUS;
    return { x: R_CENTER + r * Math.cos(angle(i)), y: R_CENTER + r * Math.sin(angle(i)) };
  };
  const ring = (level: number) =>
    axes.map((_, i) => point(i, level)).map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const shape = axes.map((a, i) => point(i, a.value));
  const hovered = hover != null ? axes[hover] : null;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${R_SIZE} ${R_SIZE}`} className="mx-auto w-full max-w-xs" role="img" aria-label={t("scoutingRadarTitle")}>
        {/* Rings at 1..5 and spokes: recessive. */}
        {[1, 2, 3, 4, 5].map((level) => (
          <polygon key={level} points={ring(level)} fill="none" stroke="currentColor" className="text-border" strokeWidth={1} />
        ))}
        {axes.map((a, i) => {
          const end = point(i, 5);
          return <line key={a.key} x1={R_CENTER} y1={R_CENTER} x2={end.x} y2={end.y} stroke="currentColor" className="text-border" strokeWidth={1} />;
        })}

        <polygon
          points={shape.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")}
          className="fill-accent/15 stroke-accent"
          strokeWidth={2}
          strokeLinejoin="round"
        />

        {shape.map((p, i) => (
          <g key={axes[i].key}>
            <circle cx={p.x} cy={p.y} r={6.5} className="fill-surface" />
            <circle cx={p.x} cy={p.y} r={4} className="fill-accent" />
            <circle cx={p.x} cy={p.y} r={14} fill="transparent" onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} />
          </g>
        ))}

        {/* Axis labels with their average — text inks, never the series color. */}
        {axes.map((a, i) => {
          const r = R_RADIUS + 18;
          const x = R_CENTER + r * Math.cos(angle(i));
          const y = R_CENTER + r * Math.sin(angle(i));
          const cos = Math.cos(angle(i));
          const anchor = Math.abs(cos) < 0.2 ? "middle" : cos > 0 ? "start" : "end";
          const label = a.label.length > 16 ? `${a.label.slice(0, 15)}…` : a.label;
          return (
            <text key={a.key} x={x} y={y} textAnchor={anchor} dominantBaseline="middle" className="fill-muted text-[10px]">
              <title>{a.label}</title>
              {label} <tspan className="fill-foreground font-semibold">{fmt(a.value, locale)}</tspan>
            </text>
          );
        })}
      </svg>
      {hovered && (
        <div className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs shadow-md">
          <span className="font-medium">{hovered.label}</span>
          <span className="ml-2 tabular-nums">{fmt(hovered.value, locale)} / 5</span>
          <span className="ml-2 text-muted">{t("scoutingScoresCount", { count: hovered.count })}</span>
        </div>
      )}
    </div>
  );
}

// Two or three players on one radar (comparison). Series colors come from
// the wrapper's --cmp-N variables (see COMPARE_COLORS_CLASS); a legend names
// them, and the page has the same numbers in a table. Axes must have a value
// for every player — the caller only passes complete axes.
export function ScoutingCompareRadar({
  axes,
  series,
}: {
  axes: { key: string; label: string }[];
  series: { name: string; color: string; values: number[] }[];
}) {
  const t = useTranslations("dashboard");
  const locale = useLocale();
  const [hover, setHover] = useState<number | null>(null);
  if (axes.length < 3 || series.length < 2) return null;

  const angle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / axes.length;
  const point = (i: number, value: number) => {
    const r = (value / 5) * R_RADIUS;
    return { x: R_CENTER + r * Math.cos(angle(i)), y: R_CENTER + r * Math.sin(angle(i)) };
  };
  const pts = (values: number[]) =>
    values.map((v, i) => point(i, v)).map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

  return (
    <div>
      <div className="relative">
        <svg
          viewBox={`0 0 ${R_SIZE} ${R_SIZE}`}
          className="mx-auto w-full max-w-sm"
          role="img"
          aria-label={t("scoutingCompareRadarTitle")}
          onPointerLeave={() => setHover(null)}
        >
          {[1, 2, 3, 4, 5].map((level) => (
            <polygon key={level} points={pts(axes.map(() => level))} fill="none" stroke="currentColor" className="text-border" strokeWidth={1} />
          ))}
          {axes.map((a, i) => {
            const end = point(i, 5);
            return (
              <g key={a.key}>
                <line x1={R_CENTER} y1={R_CENTER} x2={end.x} y2={end.y} stroke="currentColor" className="text-border" strokeWidth={1} />
                {/* Wide invisible spoke: hovering anywhere along an axis shows its values. */}
                <line
                  x1={R_CENTER}
                  y1={R_CENTER}
                  x2={end.x}
                  y2={end.y}
                  stroke="transparent"
                  strokeWidth={22}
                  onPointerEnter={() => setHover(i)}
                />
              </g>
            );
          })}
          {series.map((s, si) => (
            <polygon
              key={si}
              points={pts(s.values)}
              fill={s.color}
              fillOpacity={0.08}
              stroke={s.color}
              strokeWidth={2}
              strokeLinejoin="round"
              pointerEvents="none"
            />
          ))}
          {series.map((s, si) =>
            s.values.map((v, i) => {
              const p = point(i, v);
              return (
                <g key={`${si}-${axes[i].key}`} pointerEvents="none">
                  <circle cx={p.x} cy={p.y} r={6} className="fill-surface" />
                  <circle cx={p.x} cy={p.y} r={4} fill={s.color} />
                </g>
              );
            }),
          )}
          {axes.map((a, i) => {
            const r = R_RADIUS + 16;
            const x = R_CENTER + r * Math.cos(angle(i));
            const y = R_CENTER + r * Math.sin(angle(i));
            const cos = Math.cos(angle(i));
            const anchor = Math.abs(cos) < 0.2 ? "middle" : cos > 0 ? "start" : "end";
            const label = a.label.length > 16 ? `${a.label.slice(0, 15)}…` : a.label;
            return (
              <text
                key={a.key}
                x={x}
                y={y}
                textAnchor={anchor}
                dominantBaseline="middle"
                className={hover === i ? "fill-foreground text-[10px] font-semibold" : "fill-muted text-[10px]"}
              >
                <title>{a.label}</title>
                {label}
              </text>
            );
          })}
        </svg>
        {hover != null && (
          <div className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-md">
            <div className="mb-1 font-medium">{axes[hover].label}</div>
            {series.map((s, si) => (
              <div key={si} className="flex items-center gap-2">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: s.color }} />
                <span className="flex-1 truncate">{s.name}</span>
                <span className="font-semibold tabular-nums">{fmt(s.values[hover], locale)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      {/* Legend: always present with 2+ series (identity is never color alone). */}
      <ul className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
        {series.map((s, si) => (
          <li key={si} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
            {s.name}
          </li>
        ))}
      </ul>
    </div>
  );
}

const L_WIDTH = 480;
const L_HEIGHT = 170;
const L_PAD_LEFT = 22;
const L_PAD_RIGHT = 14;
const L_PAD_TOP = 14;
const L_PAD_BOTTOM = 24;

// Overall rating (1–5) report after report, oldest on the left. Needs 2+.
export function ScoutingEvolutionChart({
  points,
}: {
  points: { reportId: string; observedOn: string; rating: number }[];
}) {
  const t = useTranslations("dashboard");
  const locale = useLocale();
  const [hover, setHover] = useState<number | null>(null);
  if (points.length < 2) return <p className="text-xs text-muted">{t("scoutingEvolutionNotEnough")}</p>;

  const day = (d: string) => new Date(`${d}T12:00:00Z`).getTime();
  const min = day(points[0].observedOn);
  const max = day(points[points.length - 1].observedOn);
  const span = max - min;
  const plotWidth = L_WIDTH - L_PAD_LEFT - L_PAD_RIGHT;
  // Same-day reports (or all on one day) are spread evenly instead of stacked.
  const xFor = (i: number) =>
    L_PAD_LEFT + (span > 0 ? ((day(points[i].observedOn) - min) / span) * plotWidth : (i / (points.length - 1)) * plotWidth);
  const yFor = (rating: number) => L_HEIGHT - L_PAD_BOTTOM - ((rating - 1) / 4) * (L_HEIGHT - L_PAD_TOP - L_PAD_BOTTOM);
  const coords = points.map((p, i) => ({ x: xFor(i), y: yFor(p.rating), p }));
  const path = coords.map((c, i) => `${i === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * L_WIDTH;
    let nearest = 0;
    coords.forEach((c, i) => {
      if (Math.abs(c.x - x) < Math.abs(coords[nearest].x - x)) nearest = i;
    });
    setHover(nearest);
  }

  const shortDate = (d: string) =>
    new Date(`${d}T12:00:00Z`).toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "2-digit", timeZone: "UTC" });
  const hovered = hover != null ? coords[hover] : null;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${L_WIDTH} ${L_HEIGHT}`}
        className="w-full touch-none"
        role="img"
        aria-label={t("scoutingEvolutionTitle")}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
      >
        {[1, 3, 5].map((v) => (
          <g key={v}>
            <line x1={L_PAD_LEFT} x2={L_WIDTH - L_PAD_RIGHT} y1={yFor(v)} y2={yFor(v)} stroke="currentColor" className="text-border" strokeWidth={1} />
            <text x={L_PAD_LEFT - 8} y={yFor(v)} textAnchor="end" dominantBaseline="middle" className="fill-muted text-[9px]">
              {v}
            </text>
          </g>
        ))}
        {hovered && (
          <line x1={hovered.x} x2={hovered.x} y1={L_PAD_TOP} y2={L_HEIGHT - L_PAD_BOTTOM} stroke="currentColor" className="text-border" strokeWidth={1} />
        )}
        <path d={path} fill="none" className="stroke-accent" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        {coords.map((c) => (
          <g key={c.p.reportId}>
            <circle cx={c.x} cy={c.y} r={6.5} className="fill-surface" />
            <circle cx={c.x} cy={c.y} r={4} className="fill-accent" />
          </g>
        ))}
        {/* Sparse labels: first and last date only. */}
        <text x={coords[0].x} y={L_HEIGHT - 6} textAnchor="start" className="fill-muted text-[9px]">
          {shortDate(points[0].observedOn)}
        </text>
        <text x={coords[coords.length - 1].x} y={L_HEIGHT - 6} textAnchor="end" className="fill-muted text-[9px]">
          {shortDate(points[points.length - 1].observedOn)}
        </text>
      </svg>
      {hovered && (
        <div
          className="pointer-events-none absolute top-0 -translate-x-1/2 whitespace-nowrap rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs shadow-md"
          style={{ left: `${(hovered.x / L_WIDTH) * 100}%` }}
        >
          <span className="text-muted">{shortDate(hovered.p.observedOn)}</span>
          <span className="ml-2 font-semibold tabular-nums">{hovered.p.rating} / 5</span>
        </div>
      )}
    </div>
  );
}
