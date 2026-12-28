// Layers are added once. Roof and Bike+Ride views share the unclustered points.
import { distanceM } from "../geoUtils";
import type { Map as MaplibreMap } from "maplibre-gl";
import type { MapParking } from "@/models/map-parking";
import { type CoverageGrid, DISTANCE_UNIT_M } from "@/models/coverage";
import {
  DISTANCE_LEGEND,
  DISTANCE_RAMP,
  EQUIPMENT_LEGEND,
  EQUIPMENT_STEPS,
  type LegendStop,
  binExpression,
  distanceBin,
} from "./scales";
import {
  MAP_COLORS,
  MAP_LABEL_FONT,
  bindClusterZoom,
  bindPointPopup,
  ensurePointSource,
  escapeHtml,
  popupHtml,
} from "./maplibre";

export const MAP_VIEWS = [
  "anlagen",
  "ausstattung",
  "ride",
  "erreichbarkeit",
] as const;

export type MapView = (typeof MAP_VIEWS)[number];

interface ViewMeta {
  label: string;
  /** The question this view answers, shown under the switcher. */
  hint: string;
  legend: LegendStop[] | null;
  legendCaption: string;
}

export const VIEW_META: Record<MapView, ViewMeta> = {
  anlagen: {
    label: "Anlagen",
    hint: "Ein Punkt steht für eine Anlage. Beim Herauszoomen zeigt die Zahl im Kreis, wie viele Anlagen dort liegen.",
    legend: null,
    legendCaption: "",
  },
  ride: {
    label: "Bike+Ride",
    hint: "Nur markierte Umsteigeanlagen. Die Farbe zeigt das Dach, die Größe die erfasste Platzzahl.",
    legend: EQUIPMENT_LEGEND,
    legendCaption: "Überdachung",
  },
  erreichbarkeit: {
    label: "Entfernung",
    hint: "Punkt auf der Karte wählen, um die Luftlinie zur nächsten Anlage zu messen. Die Farben zeigen das 50-Meter-Raster.",
    legend: DISTANCE_LEGEND,
    legendCaption: "Entfernung zur nächsten Anlage",
  },
  ausstattung: {
    label: "Überdachung",
    hint: "Je größer der Punkt, desto mehr Plätze sind erfasst. Kleine Punkte können auch Anlagen ohne Platzzahl sein.",
    legend: EQUIPMENT_LEGEND,
    legendCaption: "Überdachung",
  },
};

// --- Sources and layers ----------------------------------------------------

const CLUSTER_SOURCE = "parkings";
const FLAT_SOURCE = "parkings-flat";
const COVERAGE_SOURCE = "coverage";

const CLUSTER_LAYER = "parking-clusters";
const CLUSTER_COUNT_LAYER = "parking-cluster-count";
const POINT_LAYER = "parking-points";
const EQUIPMENT_LAYER = "parking-equipment";
const COVERAGE_LAYER = "coverage-fill";
const COVERAGE_POINT_LAYER = "coverage-points";

const LAYERS_BY_VIEW: Record<MapView, string[]> = {
  anlagen: [CLUSTER_LAYER, CLUSTER_COUNT_LAYER, POINT_LAYER],
  erreichbarkeit: [COVERAGE_LAYER, COVERAGE_POINT_LAYER],
  ausstattung: [EQUIPMENT_LAYER],
  ride: [EQUIPMENT_LAYER],
};

const ALL_LAYERS = Object.values(LAYERS_BY_VIEW).flat();

function parkingPopup(p: MapParking): string {
  const headline = [p.type];
  headline.push(
    p.capacityTagged ? `${p.capacity} Stellplätze` : "Platzzahl fehlt",
  );

  const properties: string[] = [];
  properties.push(
    p.covered
      ? "überdacht"
      : p.equipment === "open"
        ? "ohne Dach"
        : "Dach unklar",
  );
  if (p.bikeRide) properties.push("Bike+Ride");
  if (p.fee) properties.push("kostenpflichtig");
  const access: Record<string, string> = {
    yes: "allgemein zugänglich",
    permissive: "Zugang geduldet",
    customers: "nur für Kundschaft",
    permit: "nur mit Genehmigung",
  };
  properties.push(
    p.access ? (access[p.access] ?? `Zugang: ${p.access}`) : "Zugang unklar",
  );

  return popupHtml([
    `<strong>${escapeHtml(p.name || "Fahrrad-Abstellanlage")}</strong>`,
    escapeHtml(headline.join(" · ")),
    escapeHtml(p.region || "außerhalb der Stadtteile"),
    properties.length > 0 && escapeHtml(properties.join(" · ")),
    p.operator && `Betreiber: ${escapeHtml(p.operator)}`,
    p.note && escapeHtml(p.note),
  ]);
}

/**
 * Adds every point-based layer. The clustered source drives the „Anlagen“ view;
 * the unclustered one holds the same features for the layers that must show
 * every point at every zoom, since a clustered source only ever exposes the
 * points that happen not to be in a cluster.
 */
export function addParkingLayers(
  map: MaplibreMap,
  parkings: MapParking[],
): void {
  if (map.getSource(CLUSTER_SOURCE)) return;
  ensurePointSource(map, CLUSTER_SOURCE, parkings, { cluster: true });
  ensurePointSource(map, FLAT_SOURCE, parkings);

  map.addLayer({
    id: CLUSTER_LAYER,
    type: "circle",
    source: CLUSTER_SOURCE,
    filter: ["has", "point_count"],
    paint: {
      "circle-color": MAP_COLORS.accent,
      "circle-radius": ["step", ["get", "point_count"], 18, 100, 24, 750, 32],
      "circle-stroke-width": 2,
      "circle-stroke-color": MAP_COLORS.onColor,
    },
  });

  map.addLayer({
    id: CLUSTER_COUNT_LAYER,
    type: "symbol",
    source: CLUSTER_SOURCE,
    filter: ["has", "point_count"],
    layout: {
      "text-field": ["get", "point_count_abbreviated"],
      "text-font": MAP_LABEL_FONT,
      "text-size": 12,
    },
    paint: { "text-color": MAP_COLORS.onColor },
  });

  map.addLayer({
    id: POINT_LAYER,
    type: "circle",
    source: CLUSTER_SOURCE,
    filter: ["!", ["has", "point_count"]],
    paint: {
      "circle-color": MAP_COLORS.accent,
      "circle-radius": 5,
      "circle-stroke-width": 1,
      "circle-stroke-color": MAP_COLORS.onColor,
    },
  });

  map.addLayer({
    id: EQUIPMENT_LAYER,
    type: "circle",
    source: FLAT_SOURCE,
    layout: { visibility: "none" },
    paint: {
      "circle-color": [
        "match",
        ["get", "equipment"],
        "open",
        EQUIPMENT_STEPS.open,
        "covered",
        EQUIPMENT_STEPS.covered,
        EQUIPMENT_STEPS.unknown,
      ],
      // Radius carries capacity, colour carries equipment — the two questions
      // a reader has about a facility, without a second map.
      "circle-radius": [
        "interpolate",
        ["linear"],
        ["zoom"],
        10,
        ["interpolate", ["linear"], ["get", "capacity"], 0, 2.5, 200, 8],
        16,
        ["interpolate", ["linear"], ["get", "capacity"], 0, 5, 200, 26],
      ],
      "circle-stroke-width": 1,
      "circle-stroke-color": MAP_COLORS.onColor,
      "circle-opacity": 0.85,
    },
  });

  bindPointPopup<MapParking>(map, POINT_LAYER, parkingPopup);
  bindPointPopup<MapParking>(map, EQUIPMENT_LAYER, parkingPopup);
  bindClusterZoom(map, CLUSTER_LAYER, CLUSTER_SOURCE);
}

interface CoverageStrip {
  bin: number;
}

/**
 * Expands the compact grid into the rectangles MapLibre draws, merging
 * consecutive cells of the same colour bin into one strip.
 *
 * At 50 m the raster is ~500.000 cells, and handing that many one-cell squares
 * to the tiler is seconds of work for a picture that has five colours in it.
 * Neighbours within a column almost always share a bin, so the merge gives
 * back a fraction of the features and a pixel-identical fill.
 */
function coverageFeatures(
  grid: CoverageGrid,
): GeoJSON.FeatureCollection<GeoJSON.Polygon, CoverageStrip> {
  const features: GeoJSON.Feature<GeoJSON.Polygon, CoverageStrip>[] = [];

  for (const run of grid.runs) {
    const west = grid.minLng + run.x * grid.cellLng;
    const east = west + grid.cellLng;

    let startY = 0;
    let strip: CoverageStrip | null = null;

    const flush = (endY: number) => {
      if (!strip) return;
      const south = grid.minLat + (run.y + startY) * grid.cellLat;
      const north = grid.minLat + (run.y + endY) * grid.cellLat;
      features.push({
        type: "Feature",
        properties: strip,
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [west, south],
              [east, south],
              [east, north],
              [west, north],
              [west, south],
            ],
          ],
        },
      });
    };

    run.d.forEach((units, offset) => {
      const metres = units * DISTANCE_UNIT_M;
      const bin = distanceBin(metres);

      if (strip && strip.bin === bin) {
        return;
      }

      flush(offset);
      startY = offset;
      strip = { bin };
    });

    flush(run.d.length);
  }

  return { type: "FeatureCollection", features };
}

/**
 * Adds the walking-distance raster plus a faint dot layer for the facilities
 * that produce it — without them the raster is an abstraction the reader has no
 * way to check.
 */
export function addCoverageLayers(
  map: MaplibreMap,
  grid: CoverageGrid,
  parkings: MapParking[],
): void {
  if (map.getSource(COVERAGE_SOURCE)) return;

  map.addSource(COVERAGE_SOURCE, {
    type: "geojson",
    data: coverageFeatures(grid),
  });

  map.addLayer(
    {
      id: COVERAGE_LAYER,
      type: "fill",
      source: COVERAGE_SOURCE,
      layout: { visibility: "none" },
      paint: {
        "fill-antialias": false,
        "fill-color": binExpression("bin", DISTANCE_RAMP),
        // Translucent so streets and place names stay legible underneath: the
        // raster is only readable against the geography it covers.
        "fill-opacity": 0.55,
      },
    },
    map.getStyle().layers.find((layer) => layer.type === "symbol")?.id,
  );

  map.addLayer({
    id: COVERAGE_POINT_LAYER,
    type: "circle",
    source: FLAT_SOURCE,
    layout: { visibility: "none" },
    paint: {
      "circle-color": "#1f2421",
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, 1.2, 16, 4],
      "circle-opacity": 0.75,
    },
  });

  // Read the actual click location, not the midpoint of a merged strip.
  bindPointPopup<CoverageStrip>(map, COVERAGE_LAYER, (_strip, point) => {
    let nearest: MapParking | undefined;
    let metres = Infinity;
    for (const p of parkings) {
      const d = distanceM(point.lng, point.lat, p.lng, p.lat);
      if (d < metres) {
        metres = d;
        nearest = p;
      }
    }
    if (!nearest) return "Keine Anlage erfasst";
    return popupHtml([
      `<strong>${Math.round(metres).toLocaleString("de-DE")} m Luftlinie</strong>`,
      escapeHtml(nearest.name || nearest.type),
      escapeHtml(nearest.region),
      nearest.capacityTagged ? `${nearest.capacity} Plätze` : "Platzzahl fehlt",
      `<a class="kern-link" href="https://www.openstreetmap.org/?mlat=${nearest.lat}&mlon=${nearest.lng}#map=19/${nearest.lat}/${nearest.lng}">Anlage anzeigen</a>`,
    ]);
  });
}

/** Shows the layers of one view and hides all others. */
export function setActiveView(map: MaplibreMap, view: MapView): void {
  map.setFilter(
    EQUIPMENT_LAYER,
    view === "ride" ? ["==", ["get", "bikeRide"], true] : null,
  );
  const active = new Set(LAYERS_BY_VIEW[view]);
  for (const layer of new Set(ALL_LAYERS)) {
    if (!map.getLayer(layer)) continue;
    map.setLayoutProperty(
      layer,
      "visibility",
      active.has(layer) ? "visible" : "none",
    );
  }
}
