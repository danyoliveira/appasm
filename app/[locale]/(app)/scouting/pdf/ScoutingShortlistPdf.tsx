import { Document, Page, View, Text } from "@react-pdf/renderer";
import { BORDER, Dots, MUTED, Pill, pdfStyles } from "./pdfShared";

type PillData = { label: string; colors: { fg: string; bg: string } };

// Ready-made rows per position (translated, ranked) — this file only lays
// them out.
export interface ShortlistPdfData {
  groups: {
    title: string;
    players: {
      rank: number;
      name: string;
      club: string;
      age: string;
      nationality: string;
      average: number | null;
      recommendation: PillData | null;
      status: PillData | null;
      reports: string;
    }[];
  }[];
}

export interface ShortlistPdfLabels {
  docTitle: string;
  subtitle: string;
  generatedOn: string;
  colPlayer: string;
  colAge: string;
  colNationality: string;
  colAverage: string;
  colRecommendation: string;
  colStatus: string;
  colReports: string;
  footer: string;
}

const COLS = { rank: 18, player: 141, age: 32, nationality: 72, average: 58, recommendation: 72, status: 72, reports: 50 };

export default function ScoutingShortlistPdf({
  data,
  labels,
  generatedAt,
  locale,
}: {
  data: ShortlistPdfData;
  labels: ShortlistPdfLabels;
  generatedAt: Date;
  locale: string;
}) {
  const s = pdfStyles;
  const head = (text: string, width: number, align: "left" | "center" | "right" = "left") => (
    <Text style={{ width, fontSize: 7, fontWeight: 700, color: MUTED, textTransform: "uppercase", textAlign: align }}>
      {text}
    </Text>
  );

  return (
    <Document title={labels.docTitle}>
      <Page size="A4" style={s.page} wrap>
        <View style={s.strip} />
        <View style={s.headerRow}>
          <View>
            <Text style={{ fontSize: 20, fontWeight: 700 }}>{labels.docTitle}</Text>
            <Text style={{ ...s.muted, marginTop: 3 }}>{labels.subtitle}</Text>
          </View>
          <Text style={s.generatedOn}>
            {labels.generatedOn} {generatedAt.toLocaleDateString(locale)}
          </Text>
        </View>

        {data.groups.map((group, gi) => (
          <View key={gi} wrap={false}>
            <Text style={s.sectionTitle}>
              {group.title}
              <Text style={{ color: MUTED, fontWeight: 400 }}>  ({group.players.length})</Text>
            </Text>
            <View style={{ flexDirection: "row", paddingBottom: 3, borderBottomWidth: 1, borderBottomColor: BORDER }}>
              {head("#", COLS.rank)}
              {head(labels.colPlayer, COLS.player)}
              {head(labels.colAge, COLS.age, "center")}
              {head(labels.colNationality, COLS.nationality)}
              {head(labels.colAverage, COLS.average)}
              {head(labels.colRecommendation, COLS.recommendation)}
              {head(labels.colStatus, COLS.status)}
              {head(labels.colReports, COLS.reports, "right")}
            </View>
            {group.players.map((p) => (
              <View
                key={p.rank}
                style={{ flexDirection: "row", alignItems: "center", paddingVertical: 5, borderBottomWidth: 0.5, borderBottomColor: BORDER }}
              >
                <Text style={{ width: COLS.rank, fontSize: 10, fontWeight: 700, color: MUTED }}>{p.rank}</Text>
                <View style={{ width: COLS.player, paddingRight: 6 }}>
                  <Text style={{ fontSize: 9.5, fontWeight: 700 }}>{p.name}</Text>
                  {p.club && <Text style={{ fontSize: 7.5, color: MUTED, marginTop: 1 }}>{p.club}</Text>}
                </View>
                <Text style={{ width: COLS.age, fontSize: 9, textAlign: "center" }}>{p.age}</Text>
                <Text style={{ width: COLS.nationality, fontSize: 8.5, paddingRight: 4 }}>{p.nationality}</Text>
                <View style={{ width: COLS.average, flexDirection: "row", alignItems: "center" }}>
                  <Text style={{ fontSize: 9, fontWeight: 700, width: 18 }}>{p.average != null ? p.average.toFixed(1) : "–"}</Text>
                  <Dots value={p.average} size={4} />
                </View>
                <View style={{ width: COLS.recommendation, flexDirection: "row" }}>
                  {p.recommendation ? <Pill {...p.recommendation} /> : <Text style={s.muted}>–</Text>}
                </View>
                <View style={{ width: COLS.status, flexDirection: "row" }}>
                  {p.status ? <Pill {...p.status} /> : <Text style={s.muted}>–</Text>}
                </View>
                <Text style={{ width: COLS.reports, fontSize: 9, textAlign: "right" }}>{p.reports}</Text>
              </View>
            ))}
          </View>
        ))}

        <View style={s.footer} fixed>
          <Text>{labels.footer}</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
