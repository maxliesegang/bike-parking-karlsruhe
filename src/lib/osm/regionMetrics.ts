import type { OsmBikeParking } from "@/models/osm-bike-parking";
import type { RegionInfo } from "@/models/region";
import { inspectTarget, RADII, type Destination } from "./destinations";
import { percent, round } from "../math";
import { peerGroupOf, type PeerGroup } from "./peerGroups";

export function summarize(parkings: OsmBikeParking[]) {
  const totals = {
    facilities: parkings.length,
    capacity: 0,
    missing: 0,
  };
  for (const p of parkings) {
    totals.capacity += p.capacity;

    if (!p.capacityTagged) totals.missing++;
  }
  return totals;
}

export type Stock = ReturnType<typeof summarize>;
export interface SupplyEntry extends Stock {
  name: string;
  group: PeerGroup;
  population: number | null;
  perThousand: number | null;
  ride: Stock;
  categories: Record<string, { total: number; covered: number[] }>;
}

export function coverageAt(
  entry: SupplyEntry,
  category: string,
  radius: number,
) {
  const index = RADII.indexOf(radius);
  const counts = category
    ? [entry.categories[category]]
    : Object.values(entry.categories);
  let targets = 0;
  let covered = 0;
  for (const count of counts) {
    if (!count) continue;
    targets += count.total;
    covered += count.covered[index];
  }
  return {
    targets,
    gaps: targets - covered,
    coverage: targets ? percent(covered, targets) : null,
  };
}

export function generateSupplyAnalysis(
  parkings: OsmBikeParking[],
  regions: RegionInfo[],
  targets: Destination[],
): SupplyEntry[] {
  return regions
    .map((info) => {
      const local = parkings.filter((p) => p.region === info.name);
      const stock = summarize(local);
      const destinations = targets.filter((t) => t.region === info.name);
      // Count destinations once at build time, including parking across borders.
      const categories: SupplyEntry["categories"] = {};
      for (const d of destinations) {
        const { nearest } = inspectTarget(d, parkings, RADII[0]);
        categories[d.category] ??= {
          total: 0,
          covered: RADII.map(() => 0),
        };
        const counts = categories[d.category];
        counts.total++;
        RADII.forEach((radius, i) => {
          if (nearest !== null && nearest <= radius) counts.covered[i]++;
        });
      }
      const population =
        info.population && info.population > 0 ? info.population : null;
      return {
        name: info.name,
        group: peerGroupOf(info),
        population,
        ...stock,
        categories,
        perThousand:
          population && stock.facilities > stock.missing
            ? round((stock.capacity * 1000) / population)
            : null,
        ride: summarize(local.filter((p) => p.bikeRide)),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "de"));
}
