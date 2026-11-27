import { Document, Page, View, Text, Image } from "@react-pdf/renderer";
import { ACCENT, BORDER, Dots, MUTED, PdfRadar, Pill, ScoreBar, pdfStyles } from "./pdfShared";

// Rendered by react-pdf outside the app's React tree: every string arrives
// translated and every number computed — this file only lays them out.
type PillData = { label: string; colors: { fg: string; bg: string } };

export interface PlayerPdfData {
  name: string;
  // Data URL (or null when there's no photo / it couldn't be fetched).
  photo: string | null;
  factsLine: string;
  clubLine: string;
  tiles: { label: string; value?: string; pill?: PillData; dots?: number | null }[];
  radar: { title: string; axes: { label: string; value: number }[] } | null;
  areaGroups: { title: string; average: number | null; items: { label: string; average: number; count: string }[] }[];
  latest: {
    heading: string;
    context: string;
    overall: number;
    recommendation: PillData;
    ratings: { label: string; value: number }[];
    strengths: string | null;
    weaknesses: string | null;
    summary: string | null;
  } | null;
  previous: { date: string; type: string; match: string; overall: number; recommendation: PillData }[];
}

export interface PlayerPdfLabels {
  docTitle: string;
  generatedOn: string;
  assessment: string;
  latestReport: string;
  previousReports: string;
  strengths: string;
  weaknesses: string;
  summary: string;
  overall: string;
  noReports: string;
  colDate: string;
  colType: string;
  colMatch: string;
  colOverall: string;
  colRecommendation: string;
  footer: string;
}

export default function ScoutingPlayerPdf({
  data,
  labels,
  generatedAt,
  locale,
}: {
  data: PlayerPdfData;
  labels: PlayerPdfLabels;
  generatedAt: Date;
  locale: string;
}) {
  const s = pdfStyles;
  return (
    <Document title={`${labels.docTitle} — ${data.name}`}>
      <Page size="A4" style={s.page} wrap>
        <View style={s.strip} />
        <View style={s.headerRow}>
          <Text style={s.docTitle}>{labels.docTitle}</Text>
          <Text style={s.generatedOn}>
            {labels.generatedOn} {generatedAt.toLocaleDateString(locale)}
          </Text>
        </View>

        {/* Who */}
        <View style={{ flexDirection: "row", alignItems: "center", marginTop: 14 }}>
          {data.photo && (
            // eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt
            <Image src={data.photo} style={{ width: 64, height: 64, borderRadius: 32, marginRight: 14, objectFit: "cover" }} />
          )}
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 20, fontWeight: 700 }}>{data.name}</Text>
            {data.factsLine && <Text style={{ fontSize: 10, color: "#374151", marginTop: 3 }}>{data.factsLine}</Text>}
            {data.clubLine && <Text style={{ fontSize: 9.5, color: MUTED, marginTop: 2 }}>{data.clubLine}</Text>}
          </View>
        </View>

        {/* Headline figures */}
        <View style={{ flexDirection: "row", marginTop: 14 }}>
          {data.tiles.map((tile, i) => (
            <View
              key={i}
              style={{
                flex: 1,
                borderWidth: 1,
                borderColor: BORDER,
                borderTopWidth: 2,
                borderTopColor: ACCENT,
                borderRadius: 4,
                paddingVertical: 7,
                paddingHorizontal: 6,
                marginRight: i < data.tiles.length - 1 ? 6 : 0,
                alignItems: "center",
              }}
            >
              {tile.pill ? (
                <Pill label={tile.pill.label} colors={tile.pill.colors} />
              ) : (
                <Text style={{ fontSize: 13, fontWeight: 700 }}>{tile.value ?? "–"}</Text>
              )}
              {tile.dots !== undefined && (
                <View style={{ marginTop: 3 }}>
                  <Dots value={tile.dots} />
                </View>
              )}
              <Text style={{ fontSize: 7, color: MUTED, marginTop: 3, textTransform: "uppercase" }}>{tile.label}</Text>
            </View>
          ))}
        </View>

        {/* Assessment */}
        {(data.radar || data.areaGroups.length > 0) && (
          <View wrap={false}>
            <Text style={s.sectionTitle}>{labels.assessment}</Text>
            <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
              {data.radar && (
                <View style={{ alignItems: "center", marginRight: 14 }}>
                  <Text style={{ fontSize: 8, color: MUTED, textTransform: "uppercase", marginBottom: 2 }}>
                    {data.radar.title}
                  </Text>
                  <PdfRadar axes={data.radar.axes} size={150} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                {data.areaGroups.map((group, gi) => (
                  <View key={gi} style={{ marginBottom: 8 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 3 }}>
                      <Text style={{ fontSize: 8, fontWeight: 700, color: MUTED, textTransform: "uppercase" }}>
                        {group.title}
                      </Text>
                      {group.average != null && (
                        <Text style={{ fontSize: 9, fontWeight: 700 }}>{group.average.toFixed(1)}</Text>
                      )}
                    </View>
                    {group.items.map((item, ii) => (
                      <View key={ii} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 1.5 }}>
                        <Text style={{ flex: 1, fontSize: 8.5 }}>{item.label}</Text>
                        <ScoreBar value={item.average} width={70} />
                        <Text style={{ width: 24, fontSize: 8.5, fontWeight: 700, textAlign: "right" }}>
                          {item.average.toFixed(1)}
                        </Text>
                        <Text style={{ width: 52, fontSize: 7.5, color: MUTED, textAlign: "right" }}>{item.count}</Text>
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            </View>
          </View>
        )}

        {/* Latest report, in full */}
        <Text style={s.sectionTitle}>{labels.latestReport}</Text>
        {data.latest ? (
          <View>
            <Text style={{ fontSize: 10.5, fontWeight: 700 }}>{data.latest.heading}</Text>
            {data.latest.context && <Text style={{ ...s.muted, marginTop: 2 }}>{data.latest.context}</Text>}
            <View style={{ flexDirection: "row", alignItems: "center", marginTop: 8 }}>
              <Text style={{ fontSize: 8, color: MUTED, textTransform: "uppercase", marginRight: 6 }}>{labels.overall}</Text>
              <Dots value={data.latest.overall} size={6} />
              <Text style={{ fontSize: 11, fontWeight: 700, marginLeft: 4, marginRight: 12 }}>{data.latest.overall}</Text>
              <Pill label={data.latest.recommendation.label} colors={data.latest.recommendation.colors} />
            </View>

            {data.latest.ratings.length > 0 && (
              <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 8 }}>
                {data.latest.ratings.map((r, i) => (
                  <View
                    key={i}
                    style={{
                      width: "50%",
                      flexDirection: "row",
                      alignItems: "center",
                      paddingVertical: 2,
                      paddingRight: i % 2 === 0 ? 12 : 0,
                    }}
                  >
                    <Text style={{ flex: 1, fontSize: 8.5 }}>{r.label}</Text>
                    <Dots value={r.value} />
                    <Text style={{ width: 12, fontSize: 8.5, fontWeight: 700, textAlign: "right" }}>{r.value}</Text>
                  </View>
                ))}
              </View>
            )}

            {(data.latest.strengths || data.latest.weaknesses) && (
              <View style={{ flexDirection: "row", marginTop: 10 }}>
                {data.latest.strengths && (
                  <View style={{ flex: 1, backgroundColor: "#f0fdf4", borderRadius: 4, padding: 8, marginRight: 6 }}>
                    <Text style={{ fontSize: 7.5, fontWeight: 700, color: "#15803d", textTransform: "uppercase" }}>
                      {labels.strengths}
                    </Text>
                    <Text style={{ fontSize: 9, marginTop: 3, lineHeight: 1.45 }}>{data.latest.strengths}</Text>
                  </View>
                )}
                {data.latest.weaknesses && (
                  <View style={{ flex: 1, backgroundColor: "#fef2f2", borderRadius: 4, padding: 8 }}>
                    <Text style={{ fontSize: 7.5, fontWeight: 700, color: "#dc2626", textTransform: "uppercase" }}>
                      {labels.weaknesses}
                    </Text>
                    <Text style={{ fontSize: 9, marginTop: 3, lineHeight: 1.45 }}>{data.latest.weaknesses}</Text>
                  </View>
                )}
              </View>
            )}

            {data.latest.summary && (
              <View style={{ marginTop: 10 }}>
                <Text style={{ fontSize: 7.5, fontWeight: 700, color: MUTED, textTransform: "uppercase" }}>
                  {labels.summary}
                </Text>
                <Text style={{ fontSize: 9.5, marginTop: 3, lineHeight: 1.5 }}>{data.latest.summary}</Text>
              </View>
            )}
          </View>
        ) : (
          <Text style={s.muted}>{labels.noReports}</Text>
        )}

        {/* Earlier reports, one line each */}
        {data.previous.length > 0 && (
          <View>
            <Text style={s.sectionTitle}>{labels.previousReports}</Text>
            <View style={{ flexDirection: "row", paddingBottom: 3, borderBottomWidth: 1, borderBottomColor: BORDER }}>
              {[
                { label: labels.colDate, width: 70 },
                { label: labels.colType, width: 50 },
                { label: labels.colMatch, flex: 1 },
                { label: labels.colOverall, width: 50 },
                { label: labels.colRecommendation, width: 80 },
              ].map((col, i) => (
                <Text
                  key={i}
                  style={{
                    width: col.width,
                    flex: col.flex,
                    fontSize: 7.5,
                    fontWeight: 700,
                    color: MUTED,
                    textTransform: "uppercase",
                  }}
                >
                  {col.label}
                </Text>
              ))}
            </View>
            {data.previous.map((r, i) => (
              <View
                key={i}
                wrap={false}
                style={{ flexDirection: "row", alignItems: "center", paddingVertical: 4, borderBottomWidth: 0.5, borderBottomColor: BORDER }}
              >
                <Text style={{ width: 70, fontSize: 8.5 }}>{r.date}</Text>
                <Text style={{ width: 50, fontSize: 8.5, color: MUTED }}>{r.type}</Text>
                <Text style={{ flex: 1, fontSize: 8.5 }}>{r.match}</Text>
                <View style={{ width: 50, flexDirection: "row", alignItems: "center" }}>
                  <Text style={{ fontSize: 9, fontWeight: 700, marginRight: 4 }}>{r.overall}</Text>
                  <Dots value={r.overall} size={4} />
                </View>
                <View style={{ width: 80, flexDirection: "row" }}>
                  <Pill label={r.recommendation.label} colors={r.recommendation.colors} />
                </View>
              </View>
            ))}
          </View>
        )}

        <View style={s.footer} fixed>
          <Text>{labels.footer}</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
