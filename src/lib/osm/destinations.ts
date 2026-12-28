import { parkingAccess, type Access } from "./labels";
import { distanceM } from "../geoUtils";
import type { MapParking } from "@/models/map-parking";

export interface Destination {
  id: string;
  name: string;
  category: string;
  region: string;
  lng: number;
  lat: number;
}
export const DEFAULT_RADIUS = 100;
export const RADII = [50, DEFAULT_RADIUS, 200];

type Parking = Pick<
  MapParking,
  "lng" | "lat" | "access" | "capacity" | "capacityTagged"
>;

// Use the whole study area, including facilities across district borders.
// Keep facilities with a known restriction separate from those with no tag.
export function inspectTarget(
  d: Destination,
  points: Parking[],
  radius: number,
) {
  let nearest = Infinity;
  let soleIndex = -1;
  let capacity = 0;
  let missing = 0;
  let facilities = 0;
  let access: Access | null = null;
  for (const [index, p] of points.entries()) {
    const distance = distanceM(d.lng, d.lat, p.lng, p.lat);
    nearest = Math.min(nearest, distance);
    if (distance > radius) continue;
    facilities++;
    soleIndex = index;
    capacity += p.capacity;
    if (!p.capacityTagged) missing++;
    // One public option suffices. Only call a target restricted if all are.
    const current = parkingAccess(p.access);
    if (
      !access ||
      current === "public" ||
      (current === "unknown" && access === "restricted")
    ) {
      access = current;
    }
  }
  return {
    ...d,
    soleIndex: facilities === 1 ? soleIndex : null,
    nearest: Number.isFinite(nearest) ? Math.ceil(nearest) : null,
    facilities,
    capacity,
    missing,
    access,
  };
}
export type Target = ReturnType<typeof inspectTarget>;

// Greedy set cover over candidate points at mapped destinations. Remove a
// group before choosing the next one so each gap is counted at most once.
export function candidateGroups(gaps: Target[], radius: number) {
  const candidates = gaps.map((center) => ({
    center,
    nearby: gaps.filter(
      (d) => distanceM(d.lng, d.lat, center.lng, center.lat) <= radius,
    ),
  }));
  const used = new Set<string>();
  const result = [];
  for (let i = 0; i < 3; i++) {
    const next = candidates
      .filter((c) => !used.has(c.center.id))
      .map((c) => ({ ...c, nearby: c.nearby.filter((d) => !used.has(d.id)) }))
      .sort(
        (a, b) =>
          b.nearby.length - a.nearby.length ||
          (b.center.nearest ?? 0) - (a.center.nearest ?? 0),
      )[0];
    if (!next || next.nearby.length < 2) break;
    result.push(next);
    for (const d of next.nearby) used.add(d.id);
  }
  return result;
}

// A facility can be the sole option for several destinations. Count the
// physical facility once, irrespective of how many destinations point to it.
export function sharedFacilities(targets: Target[], points: MapParking[]) {
  const byIndex = new Map<number, Target[]>();
  for (const d of targets) {
    if (d.soleIndex === null) continue;
    const group = byIndex.get(d.soleIndex) ?? [];
    group.push(d);
    byIndex.set(d.soleIndex, group);
  }
  return [...byIndex]
    .filter(([, nearby]) => nearby.length > 1)
    .map(([index, nearby]) => ({ parking: points[index], nearby }))
    .sort((a, b) => b.nearby.length - a.nearby.length);
}
