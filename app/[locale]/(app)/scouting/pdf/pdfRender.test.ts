import fs from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import type { ReactElement } from "react";
import { registerPdfFonts } from "@/lib/pdfFonts";
import ScoutingPlayerPdf, { type PlayerPdfData, type PlayerPdfLabels } from "./ScoutingPlayerPdf";
import ScoutingShortlistPdf, { type ShortlistPdfData, type ShortlistPdfLabels } from "./ScoutingShortlistPdf";
import { RECOMMENDATION_COLORS, STATUS_COLORS } from "./pdfShared";

// Renders both scouting PDFs for real (with the app's own fonts), so a
// layout or style error fails here instead of on the coach's screen.
registerPdfFonts(path.resolve(import.meta.dirname, "../../../../../public/fonts"));

// Set SCOUTING_PDF_OUT to a folder to also save the rendered files (to look at them).
async function render(element: unknown, name: string) {
  const buffer = await renderToBuffer(element as ReactElement<DocumentProps>);
  const out = process.env.SCOUTING_PDF_OUT;
  if (out) fs.writeFileSync(path.join(out, name), buffer);
  return buffer;
}
const isPdf = (buffer: Buffer) => buffer.subarray(0, 5).toString() === "%PDF-";

const playerLabels: PlayerPdfLabels = {
  docTitle: "Relatório de scouting",
  generatedOn: "Gerado em",
  assessment: "Avaliação",
  latestReport: "Último relatório",
  previousReports: "Relatórios anteriores",
  strengths: "Pontos fortes",
  weaknesses: "Pontos fracos",
  summary: "Observações",
  overall: "Avaliação geral",
  noReports: "Sem relatórios",
  colDate: "Data",
  colType: "Tipo",
  colMatch: "Jogo",
  colOverall: "Geral",
  colRecommendation: "Recomendação",
  footer: "Relatório gerado automaticamente pela plataforma ASM.",
};

describe("scouting PDFs", () => {
  it("renders a full player report (accented names, radar, both report sections)", async () => {
    const data: PlayerPdfData = {
      name: "Luka Borevković",
      photo: null,
      factsLine: "Médio centro  ·  20 anos  ·  Pé esq.",
      clubLine: "Benfica B  ·  Croácia",
      tiles: [
        { label: "Relatórios", value: "3" },
        { label: "Média", value: "3.7", dots: 3.7 },
        { label: "Última recomendação", pill: { label: "Contratar", colors: RECOMMENDATION_COLORS.sign } },
        { label: "Estado", pill: { label: "Prioritário", colors: STATUS_COLORS.priority } },
      ],
      radar: {
        title: "Média por área",
        axes: [
          { label: "Técnico", value: 4.2 },
          { label: "Tático", value: 3.5 },
          { label: "Físico", value: 3 },
          { label: "Mental", value: 4 },
        ],
      },
      areaGroups: [
        { title: "Técnico", average: 4.2, items: [{ label: "Passe", average: 4.5, count: "2 relatórios" }] },
        { title: "Mental", average: 4, items: [{ label: "Tomada de decisão", average: 4, count: "1 relatório" }] },
      ],
      latest: {
        heading: "1 nov. 2026  ·  Jogo  ·  Benfica B 2-1 Porto B",
        context: "Liga 2  ·  Ao vivo  ·  90' vistos",
        overall: 4,
        recommendation: { label: "Contratar", colors: RECOMMENDATION_COLORS.sign },
        ratings: [
          { label: "Passe", value: 5 },
          { label: "Tomada de decisão", value: 4 },
        ],
        strengths: "Visão de jogo, primeiro toque orientado.",
        weaknesses: "Jogo aéreo.",
        summary: "Muito acima do nível da competição. ".repeat(20),
      },
      previous: [
        { date: "1 set. 2026", type: "Geral", match: "–", overall: 3, recommendation: { label: "Seguir", colors: RECOMMENDATION_COLORS.follow } },
      ],
    };
    const buffer = await render(
      createElement(ScoutingPlayerPdf, { data, labels: playerLabels, generatedAt: new Date("2026-11-27"), locale: "pt" }),
      ["player-full.pdf","player-empty.pdf","shortlist.pdf"][0],
    );
    expect(isPdf(buffer)).toBe(true);
  });

  it("renders the reported case: earlier reports starting at the bottom of page 1", async () => {
    const data: PlayerPdfData = {
      name: "Z. Debast",
      photo: null,
      factsLine: "Defesa central  ·  23 anos  ·  Pé dir.",
      clubLine: "Sporting CP  ·  Bélgica",
      tiles: [
        { label: "Relatórios", value: "3" },
        { label: "Média", value: "2.3", dots: 2.3 },
        { label: "Última recomendação", pill: { label: "Seguir", colors: RECOMMENDATION_COLORS.follow } },
        { label: "Estado", pill: { label: "Observado", colors: STATUS_COLORS.observed } },
      ],
      radar: {
        title: "Média por área",
        axes: [
          { label: "Técnico", value: 2.3 },
          { label: "Tático", value: 3 },
          { label: "Físico", value: 2.7 },
          { label: "Mental", value: 3.3 },
        ],
      },
      areaGroups: [
        { title: "Técnico", average: 2.3, items: [] },
        { title: "Tático", average: 3, items: [] },
        { title: "Físico", average: 2.7, items: [] },
        { title: "Mental", average: 3.3, items: [] },
      ],
      latest: {
        heading: "27 de nov. de 2026  ·  Geral",
        context: "Sporting CP",
        overall: 1,
        recommendation: { label: "Seguir", colors: RECOMMENDATION_COLORS.follow },
        ratings: [
          { label: "Técnico", value: 1 },
          { label: "Tático", value: 1 },
          { label: "Físico", value: 1 },
          { label: "Mental", value: 1 },
        ],
        strengths: "Boa saída de bola.",
        weaknesses: "Lento a recuperar.",
        summary: "Notas curtas.",
      },
      previous: [
        { date: "27/11/2026", type: "Geral", match: "–", overall: 2, recommendation: { label: "Descartar", colors: RECOMMENDATION_COLORS.discard } },
        { date: "27/11/2026", type: "Geral", match: "–", overall: 4, recommendation: { label: "Seguir", colors: RECOMMENDATION_COLORS.follow } },
      ],
    };
    const buffer = await render(
      createElement(ScoutingPlayerPdf, { data, labels: playerLabels, generatedAt: new Date("2026-11-27"), locale: "pt" }),
      "player-reported.pdf",
    );
    expect(isPdf(buffer)).toBe(true);
  });

  it("renders a player with no reports and no radar", async () => {
    const data: PlayerPdfData = {
      name: "Sem Relatórios",
      photo: null,
      factsLine: "",
      clubLine: "",
      tiles: [{ label: "Relatórios", value: "0" }],
      radar: null,
      areaGroups: [],
      latest: null,
      previous: [],
    };
    const buffer = await render(
      createElement(ScoutingPlayerPdf, { data, labels: playerLabels, generatedAt: new Date("2026-11-27"), locale: "pt" }),
      ["player-full.pdf","player-empty.pdf","shortlist.pdf"][1],
    );
    expect(isPdf(buffer)).toBe(true);
  });

  it("renders the shortlist", async () => {
    const data: ShortlistPdfData = {
      groups: [
        {
          title: "Defesa esquerdo",
          players: [
            {
              rank: 1,
              name: "Kamiński",
              club: "Lech Poznań",
              age: "21",
              nationality: "Polónia",
              average: 4.1,
              recommendation: { label: "Contratar", colors: RECOMMENDATION_COLORS.sign },
              status: { label: "Em negociação", colors: STATUS_COLORS.negotiating },
              reports: "4",
            },
            {
              rank: 2,
              name: "Sem dados",
              club: "",
              age: "–",
              nationality: "–",
              average: null,
              recommendation: null,
              status: null,
              reports: "0",
            },
          ],
        },
      ],
    };
    const labels: ShortlistPdfLabels = {
      docTitle: "Shortlist",
      subtitle: "Por posição, por ordem de preferência.",
      generatedOn: "Gerado em",
      colPlayer: "Jogador",
      colAge: "Idade",
      colNationality: "Nacionalidade",
      colAverage: "Média",
      colRecommendation: "Recomendação",
      colStatus: "Estado",
      colReports: "Relatórios",
      footer: "Relatório gerado automaticamente pela plataforma ASM.",
    };
    const buffer = await render(
      createElement(ScoutingShortlistPdf, { data, labels, generatedAt: new Date("2026-11-27"), locale: "pt" }),
      ["player-full.pdf","player-empty.pdf","shortlist.pdf"][2],
    );
    expect(isPdf(buffer)).toBe(true);
  });
});
