import type { OsmSnapshot } from "../osmHistoryMapper";

/**
 * One monthly measuring point, split into the two stacked series the charts
 * draw. The Umland figures are derived as "total minus city"; both
 * are null on snapshots recorded before city tracking existed, so charts skip
 * those segments instead of drawing a drop to zero.
 */
export interface HistoryPoint {
  date: string; // YYYY-MM-DD
  capacityCity: number | null;
  capacityUmland: number | null;
  facilitiesCity: number | null;
  facilitiesUmland: number | null;
}

/** Year-end state plus the growth that happened during that year. */
export interface HistoryYear {
  year: string;
  capacity: number;
  facilities: number;
  capacityDeltaCity: number;
  capacityDeltaUmland: number;
  capacityDelta: number;
  facilityDelta: number;
  growthPercent: number;
  /** True for the current, not-yet-complete year. */
  partial: boolean;
}

export function buildHistoryPoints(history: OsmSnapshot[]): HistoryPoint[] {
  return history.map((s) => ({
    date: s.date,
    capacityCity: s.cityCapacity ?? null,
    capacityUmland:
      s.cityCapacity == null ? null : s.totalCapacity - s.cityCapacity,
    facilitiesCity: s.cityFacilities ?? null,
    facilitiesUmland:
      s.cityFacilities == null ? null : s.totalFacilities - s.cityFacilities,
  }));
}

/**
 * Aggregate to year-end values. The growth attributed to a year is the change
 * from the previous year's last measuring point; for the first year it is the
 * change within that year, which understates it slightly (the series starts
 * mid-history) but never invents growth.
 */
export function buildHistoryYears(history: OsmSnapshot[]): HistoryYear[] {
  const lastPerYear: Record<string, OsmSnapshot> = {};
  const firstPerYear: Record<string, OsmSnapshot> = {};
  for (const s of history) {
    const year = s.date.slice(0, 4);
    firstPerYear[year] ??= s;
    lastPerYear[year] = s;
  }

  const years = Object.keys(lastPerYear).sort();
  const currentYear = history[history.length - 1]?.date.slice(0, 4);

  return years.map((year, i) => {
    const end = lastPerYear[year];
    const base = i > 0 ? lastPerYear[years[i - 1]] : firstPerYear[year];
    const capacityDelta = end.totalCapacity - base.totalCapacity;
    const deltaCity =
      end.cityCapacity == null || base.cityCapacity == null
        ? 0
        : end.cityCapacity - base.cityCapacity;

    return {
      year,
      capacity: end.totalCapacity,
      facilities: end.totalFacilities,
      capacityDeltaCity: deltaCity,
      capacityDeltaUmland: capacityDelta - deltaCity,
      capacityDelta,
      facilityDelta: end.totalFacilities - base.totalFacilities,
      growthPercent:
        base.totalCapacity > 0 ? (capacityDelta / base.totalCapacity) * 100 : 0,
      partial: year === currentYear,
    };
  });
}
