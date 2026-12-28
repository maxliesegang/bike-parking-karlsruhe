import fs from "node:fs";
import path from "node:path";
import type { FeatureCollection, Point } from "geojson";
import { distanceM } from "../geoUtils";
import type { DistrictFeature } from "../osmDataFetcher";
import { findContainingRegion } from "./regions";
import type { Destination } from "./destinations";

function category(t: Record<string, string>) {
  if (["station", "halt", "tram_stop"].includes(t.railway))
    return "Bahn & Tram";
  if (t.shop === "bakery") return "Bäckereien";
  if (["supermarket", "discount", "chemist", "convenience"].includes(t.shop))
    return "Einkauf";
  if (["cafe", "restaurant"].includes(t.amenity)) return "Cafés & Restaurants";
  if (t.amenity === "pharmacy") return "Apotheken";
  if (t.amenity === "school") return "Schulen";
  if (t.amenity === "kindergarten") return "Kitas";
  if (t.amenity === "hospital" || t.amenity === "clinic") return "Gesundheit";
  if (["sports_centre", "swimming_area", "stadium"].includes(t.leisure))
    return "Sport";
  return "Kultur & öffentliche Einrichtungen";
}

export function loadDestinations(districts: DistrictFeature[]) {
  const raw = JSON.parse(
    fs.readFileSync(
      path.join(process.cwd(), "data/osm-destinations.geojson"),
      "utf8",
    ),
  ) as FeatureCollection<Point, Record<string, string>> & { timestamp: string };
  const targets: Destination[] = [];
  for (const f of raw.features) {
    const t = f.properties;
    if (!t.name || ["private", "no", "restricted"].includes(t.access)) continue;
    const [lng, lat] = f.geometry.coordinates;
    const { region, regionLevel } = findContainingRegion(lng, lat, districts);
    if (!regionLevel) continue;
    const kind = category(t);
    const name = t.name.trim();
    // Opposite tram platforms and duplicate node/area representations.
    if (
      targets.some(
        (d) =>
          d.category === kind &&
          d.name.toLowerCase() === name.toLowerCase() &&
          distanceM(lng, lat, d.lng, d.lat) <= 100,
      )
    )
      continue;
    targets.push({ id: String(f.id), name, category: kind, region, lng, lat });
  }
  return { targets, date: raw.timestamp.slice(0, 10) };
}
