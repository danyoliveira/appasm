import { StyleSheet, Svg, Polygon, Line, Circle, View, Text } from "@react-pdf/renderer";
import { PDF_FONT } from "@/lib/pdfFonts";
import type { PlayerStatus, Recommendation } from "@/lib/scouting";

// Shared look for the scouting PDFs — same family as the pre/post-game ones
// (Geist, a color strip on top, a fixed footer with page numbers).

export const ACCENT = "#1c3a5e";
export const MUTED = "#6b7280";
export const BORDER = "#e5e7eb";
export const TEXT = "#1f2937";

export const RECOMMENDATION_COLORS: Record<Recommendation, { fg: string; bg: string }> = {
  sign: { fg: "#15803d", bg: "#dcfce7" },
  follow: { fg: ACCENT, bg: "#e0e7f1" },
  review: { fg: "#b45309", bg: "#fef3c7" },
  discard: { fg: "#dc2626", bg: "#fee2e2" },
};

export const STATUS_COLORS: Record<PlayerStatus, { fg: string; bg: string }> = {
  observed: { fg: "#4b5563", bg: "#f3f4f6" },
  following: { fg: ACCENT, bg: "#e0e7f1" },
  priority: { fg: "#b45309", bg: "#fef3c7" },
  negotiating: { fg: "#6d28d9", bg: "#ede9fe" },
  signed: { fg: "#15803d", bg: "#dcfce7" },
  discarded: { fg: "#dc2626", bg: "#fee2e2" },
};

export const pdfStyles = StyleSheet.create({
  page: { padding: 40, paddingBottom: 56, fontSize: 10, fontFamily: PDF_FONT, color: TEXT },
  strip: { height: 4, backgroundColor: ACCENT, marginBottom: 12 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  docTitle: { fontSize: 11, color: "#4b5563" },
  generatedOn: { fontSize: 8, color: MUTED, textAlign: "right" },
  sectionTitle: {
    fontSize: 11,
    fontWeight: 700,
    marginTop: 18,
    marginBottom: 8,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  muted: { fontSize: 9, color: MUTED },
  pill: { fontSize: 8, fontWeight: 700, paddingVertical: 2, paddingHorizontal: 6, borderRadius: 8 },
  footer: {
    position: "absolute",
    bottom: 24,
    left: 40,
    right: 40,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 8,
    color: MUTED,
    borderTopWidth: 1,
    borderTopColor: BORDER,
    paddingTop: 8,
  },
});

export function Pill({ label, colors }: { label: string; colors: { fg: string; bg: string } }) {
  return <Text style={[pdfStyles.pill, { color: colors.fg, backgroundColor: colors.bg }]}>{label}</Text>;
}

// Five dots, the first `value` filled (rounded).
export function Dots({ value, size = 5 }: { value: number | null; size?: number }) {
  const filled = value == null ? 0 : Math.round(value);
  return (
    <View style={{ flexDirection: "row" }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <View
          key={n}
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            marginRight: 2,
            backgroundColor: n <= filled ? ACCENT : BORDER,
          }}
        />
      ))}
    </View>
  );
}

// A 1–5 bar (track + fill), for averages.
export function ScoreBar({ value, width = 90 }: { value: number; width?: number }) {
  return (
    <View style={{ width, height: 4, borderRadius: 2, backgroundColor: BORDER }}>
      <View style={{ width: (value / 5) * width, height: 4, borderRadius: 2, backgroundColor: ACCENT }} />
    </View>
  );
}

// Single-series radar (1–5), labels placed around it as text.
export function PdfRadar({ axes, size = 190 }: { axes: { label: string; value: number }[]; size?: number }) {
  if (axes.length < 3) return null;
  const pad = 46; // room for the labels
  const total = size + pad * 2;
  const c = total / 2;
  const radius = size / 2;
  const angle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / axes.length;
  const at = (i: number, value: number) => {
    const r = (value / 5) * radius;
    return { x: c + r * Math.cos(angle(i)), y: c + r * Math.sin(angle(i)) };
  };
  const ring = (level: number) => axes.map((_, i) => at(i, level)).map((p) => `${p.x},${p.y}`).join(" ");
  const shape = axes.map((a, i) => at(i, a.value));

  return (
    <View style={{ position: "relative", width: total, height: total }}>
      <Svg width={total} height={total} viewBox={`0 0 ${total} ${total}`}>
        {[1, 2, 3, 4, 5].map((level) => (
          <Polygon key={level} points={ring(level)} fill="none" stroke={BORDER} strokeWidth={0.8} />
        ))}
        {axes.map((_, i) => {
          const end = at(i, 5);
          return <Line key={i} x1={c} y1={c} x2={end.x} y2={end.y} stroke={BORDER} strokeWidth={0.8} />;
        })}
        <Polygon
          points={shape.map((p) => `${p.x},${p.y}`).join(" ")}
          fill={ACCENT}
          fillOpacity={0.15}
          stroke={ACCENT}
          strokeWidth={1.6}
        />
        {shape.map((p, i) => (
          <Circle key={i} cx={p.x} cy={p.y} r={2.6} fill={ACCENT} />
        ))}
      </Svg>
      {axes.map((a, i) => {
        const r = radius + 12;
        const x = c + r * Math.cos(angle(i));
        const y = c + r * Math.sin(angle(i));
        const cos = Math.cos(angle(i));
        const width = 84;
        const left = Math.abs(cos) < 0.2 ? x - width / 2 : cos > 0 ? x : x - width;
        const align = Math.abs(cos) < 0.2 ? "center" : cos > 0 ? "left" : "right";
        return (
          <View key={i} style={{ position: "absolute", left, top: y - 9, width }}>
            <Text style={{ fontSize: 7.5, color: MUTED, textAlign: align }}>{a.label}</Text>
            <Text style={{ fontSize: 8.5, fontWeight: 700, textAlign: align }}>
              {a.value.toFixed(1)}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

// "YYYY-MM-DD" as a calendar day in the given locale.
export function formatPdfDay(date: string, locale: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

// Short numeric form for table cells ("27/11/2026"), which never wraps.
export function formatPdfShortDay(date: string, locale: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  });
}

// An image the PDF can embed: fetched up front as a data URL, so a photo
// host without CORS headers just means "no photo" instead of a failed PDF.
export async function toDataUrl(url: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export function slugify(name: string) {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
