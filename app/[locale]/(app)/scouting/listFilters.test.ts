import { describe, expect, it } from "vitest";
import type { ScoutingListRow } from "./ScoutingList";
import { EMPTY_FILTERS, activeFilterCount, countryOptions, filterRows, sortRows } from "./listFilters";

function row(overrides: Partial<ScoutingListRow>): ScoutingListRow {
  return {
    id: "x",
    name: "X",
    photoUrl: null,
    age: null,
    flagUrl: null,
    nationalityLabel: null,
    clubName: null,
    clubLogo: null,
    position: null,
    group: null,
    reportCount: 0,
    averageOverall: null,
    latestRecommendation: null,
    lastObservedOn: null,
    createdAt: "2026-01-01T00:00:00Z",
    tracking: null,
    ...overrides,
  };
}

const ana = row({ id: "ana", name: "Ana", age: 19, nationalityLabel: "Portugal", group: "midfielder", reportCount: 3, averageOverall: 4, latestRecommendation: "sign", lastObservedOn: "2026-10-01" });
const bruno = row({ id: "bruno", name: "Bruno", age: 24, nationalityLabel: "Brasil", group: "attacker", reportCount: 1, averageOverall: 3.5, clubName: "Santos", lastObservedOn: "2026-11-01" });
const caio = row({ id: "caio", name: "Caio", age: null, nationalityLabel: "Portugal", group: "midfielder", tracking: { playerId: "caio", status: "priority", statusChangedAt: null, shortlisted: false, shortlistOrder: 0 } });
const rows = [ana, bruno, caio];
const ids = (list: ScoutingListRow[]) => list.map((r) => r.id);

describe("filterRows", () => {
  it("returns everyone with no filters", () => {
    expect(ids(filterRows(rows, EMPTY_FILTERS))).toEqual(["ana", "bruno", "caio"]);
  });

  it("filters by country and position together", () => {
    expect(ids(filterRows(rows, { ...EMPTY_FILTERS, country: "Portugal", group: "midfielder" }))).toEqual(["ana", "caio"]);
  });

  it("filters by an age range, leaving out unknown ages", () => {
    expect(ids(filterRows(rows, { ...EMPTY_FILTERS, ageMax: 21 }))).toEqual(["ana"]);
    expect(ids(filterRows(rows, { ...EMPTY_FILTERS, ageMin: 20, ageMax: 30 }))).toEqual(["bruno"]);
  });

  it("filters by status, including 'no status'", () => {
    expect(ids(filterRows(rows, { ...EMPTY_FILTERS, status: "priority" }))).toEqual(["caio"]);
    expect(ids(filterRows(rows, { ...EMPTY_FILTERS, status: "none" }))).toEqual(["ana", "bruno"]);
  });

  it("searches name and club, ignoring accents and case", () => {
    expect(ids(filterRows(rows, { ...EMPTY_FILTERS, query: "SÁNTOS" }))).toEqual(["bruno"]);
  });
});

describe("sortRows", () => {
  it("sorts youngest first with unknown ages last", () => {
    expect(ids(sortRows(rows, "youngest", "pt"))).toEqual(["ana", "bruno", "caio"]);
  });

  it("sorts by number of reports, then name", () => {
    expect(ids(sortRows(rows, "reports", "pt"))).toEqual(["ana", "bruno", "caio"]);
  });

  it("sorts most recently watched first", () => {
    expect(ids(sortRows(rows, "recent", "pt"))[0]).toBe("bruno");
  });
});

describe("countryOptions / activeFilterCount", () => {
  it("lists each country once with a count, alphabetically", () => {
    expect(countryOptions(rows, "pt").map((c) => [c.label, c.count])).toEqual([
      ["Brasil", 1],
      ["Portugal", 2],
    ]);
  });

  it("counts an age range as one filter", () => {
    expect(activeFilterCount({ ...EMPTY_FILTERS, ageMin: 18, ageMax: 23, country: "Portugal" })).toBe(2);
  });
});
