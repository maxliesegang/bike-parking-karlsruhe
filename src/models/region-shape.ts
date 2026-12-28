import type { PeerGroup } from "@/lib/osm/peerGroups";

// URL (relative to the Next basePath) of the choropleth polygons.
export const REGION_SHAPES_URL = "/data/regions.geojson";

// The map joins the current comparison to the static geometry by name.
export interface RegionShapeProperties {
  name: string;
  group: PeerGroup;
}
export interface RegionComparison extends RegionShapeProperties {
  coverage: number | null;
  targets: number;
  gaps: number;
}
