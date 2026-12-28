import { useEffect } from "react";
import { useRouter } from "next/router";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { MapCanvas } from "./MapCanvas";
import { useMapLibre } from "@/lib/map/useMapLibre";
import { useJson } from "@/lib/map/useJson";
import {
  MAP_COLORS,
  bindPointPopup,
  closeMapPopup,
  escapeHtml,
  popupHtml,
} from "@/lib/map/maplibre";
import {
  SUPPLY_BREAKS,
  SUPPLY_LEGEND,
  SUPPLY_NO_DATA,
  SUPPLY_NO_DATA_STOP,
  SUPPLY_RAMP,
  stepExpression,
} from "@/lib/map/scales";
import { MapLegend } from "@/components/MapLegend";
import type { PeerGroup } from "@/lib/osm/peerGroups";
import {
  REGION_SHAPES_URL,
  type RegionShapeProperties,
  type RegionComparison,
} from "@/models/region-shape";

const SOURCE_ID = "regions";
const FILL_LAYER = "region-fill";
const LINE_LAYER = "region-outline";

type Shapes = GeoJSON.FeatureCollection<
  GeoJSON.MultiPolygon,
  RegionShapeProperties
>;

function regionPopup(r: RegionComparison & { radius: number }): string {
  return popupHtml([
    `<strong>${escapeHtml(r.name)}</strong>`,
    ...(r.coverage == null
      ? ["Keine Ziele erfasst"]
      : [
          `${r.coverage.toLocaleString("de-DE")} % mit Anlage in ${r.radius} m`,
          `${r.gaps} von ${r.targets} ohne Anlage`,
        ]),
  ]);
}
export default function SupplyMapInner({
  group,
  rows,
  radius,
}: {
  group: PeerGroup;
  rows: RegionComparison[];
  radius: number;
}) {
  const { basePath } = useRouter();
  const canvas = useMapLibre();
  const { map } = canvas;
  const { data: shapes, failed } = useJson<Shapes>(
    `${basePath}${REGION_SHAPES_URL}`,
    true,
  );

  useEffect(() => {
    if (!map || !shapes) return;

    const values = new Map(rows.map((r) => [r.name, r]));
    const data = {
      ...shapes,
      features: shapes.features.flatMap((f) => {
        const row = values.get(f.properties.name);
        if (!row) return [];
        const { coverage, targets, gaps } = row;
        return [
          {
            ...f,
            properties: { ...f.properties, coverage, targets, gaps, radius },
          },
        ];
      }),
    };
    closeMapPopup(map);
    const source = map.getSource<maplibregl.GeoJSONSource>(SOURCE_ID);
    if (source) source.setData(data);
    else {
      map.addSource(SOURCE_ID, { type: "geojson", data });

      map.addLayer({
        id: FILL_LAYER,
        type: "fill",
        source: SOURCE_ID,
        paint: {
          // Regions without destinations get the neutral grey rather than
          // the ramp's lightest step — "unknown" must not read as "almost none".
          "fill-color": [
            "case",
            ["==", ["get", "coverage"], null],
            SUPPLY_NO_DATA,
            stepExpression("coverage", SUPPLY_BREAKS, SUPPLY_RAMP),
          ] as maplibregl.ExpressionSpecification,
          "fill-opacity": 0.72,
        },
      });

      map.addLayer({
        id: LINE_LAYER,
        type: "line",
        source: SOURCE_ID,
        paint: {
          "line-color": MAP_COLORS.onColor,
          "line-width": 1.2,
        },
      });

      bindPointPopup<RegionComparison & { radius: number }>(
        map,
        FILL_LAYER,
        regionPopup,
      );
    }
  }, [map, shapes, rows, radius]);

  useEffect(() => {
    if (!map || !shapes) return;
    // Frame whatever is selected — the Umland reaches well past the city view
    // the base map opens on.
    const bounds = new maplibregl.LngLatBounds();
    let framed = false;
    for (const feature of shapes.features) {
      if (feature.properties.group !== group) continue;
      for (const polygon of feature.geometry.coordinates) {
        for (const [lng, lat] of polygon[0]) {
          bounds.extend([lng, lat]);
          framed = true;
        }
      }
    }
    if (framed) map.fitBounds(bounds, { padding: 24, duration: 400 });
  }, [map, shapes, group]);

  if (failed) {
    return (
      <div className="app-loading">
        <p className="app-muted">Kartendaten konnten nicht geladen werden.</p>
      </div>
    );
  }

  return (
    <div className="app-map app-map--bounded">
      <div className="app-map-frame">
        <MapCanvas {...canvas} />
      </div>
      <MapLegend
        stops={
          rows.some((r) => r.coverage === null)
            ? [...SUPPLY_LEGEND, SUPPLY_NO_DATA_STOP]
            : SUPPLY_LEGEND
        }
        caption={`Ziele mit Anlage in ${radius} m`}
      />
    </div>
  );
}
