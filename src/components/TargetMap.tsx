import { useEffect } from "react";
import { LngLatBounds, type GeoJSONSource } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { MapCanvas } from "./MapCanvas";
import { useMapLibre } from "@/lib/map/useMapLibre";
import { ensurePointSource, MAP_COLORS } from "@/lib/map/maplibre";
import type { Target } from "@/lib/osm/destinations";
import type { MapParking } from "@/models/map-parking";

interface Props {
  targets: Target[];
  points: MapParking[];
  selected?: Pick<Target, "lat" | "lng">;
  radius: number;
  onSelect: (id: string) => void;
}

export default function TargetMap({
  targets,
  points,
  selected,
  radius,
  onSelect,
}: Props) {
  const canvas = useMapLibre();
  const { map } = canvas;
  useEffect(() => {
    if (!map) return;
    if (ensurePointSource(map, "nearby", points)) {
      map.addLayer({
        id: "nearby",
        source: "nearby",
        type: "circle",
        minzoom: 14,
        paint: {
          "circle-color": MAP_COLORS.parking,
          "circle-radius": 5,
          "circle-stroke-width": 1,
          "circle-stroke-color": "white",
        },
      });
    }
  }, [map, points]);
  useEffect(() => {
    if (!map) return;
    if (ensurePointSource(map, "targets", targets)) {
      map.addLayer({
        id: "targets",
        source: "targets",
        type: "circle",
        paint: {
          "circle-color": [
            "case",
            ["==", ["get", "facilities"], 0],
            MAP_COLORS.attention,
            MAP_COLORS.accent,
          ],
          "circle-radius": ["case", ["==", ["get", "facilities"], 0], 7, 4],
          "circle-stroke-color": "white",
          "circle-stroke-width": 1.5,
        },
      });
    }
    const pick = (event: import("maplibre-gl").MapLayerMouseEvent) => {
      const id = event.features?.[0]?.properties.id;
      if (id) onSelect(id);
    };
    const enter = () => {
      map.getCanvas().style.cursor = "pointer";
    };
    const leave = () => {
      map.getCanvas().style.cursor = "";
    };
    map.on("click", "targets", pick);
    map.on("mouseenter", "targets", enter);
    map.on("mouseleave", "targets", leave);
    return () => {
      map.off("click", "targets", pick);
      map.off("mouseenter", "targets", enter);
      map.off("mouseleave", "targets", leave);
    };
  }, [map, targets, onSelect]);
  useEffect(() => {
    if (!map || !targets.length) return;
    if (ensurePointSource(map, "focus", selected ? [selected] : [])) {
      map.addLayer({
        id: "focus",
        type: "circle",
        source: "focus",
        paint: {
          "circle-radius": 11,
          "circle-color": "transparent",
          "circle-stroke-width": 3,
          "circle-stroke-color": "#141525",
        },
      });
    }
    const ring: GeoJSON.FeatureCollection<GeoJSON.Polygon> = {
      type: "FeatureCollection",
      features: [],
    };
    if (selected) {
      const dy = radius / 111195;
      const dx = dy / Math.cos((selected.lat * Math.PI) / 180);
      const path = Array.from({ length: 72 }, (_, i) => [
        selected.lng + dx * Math.cos((i * Math.PI) / 36),
        selected.lat + dy * Math.sin((i * Math.PI) / 36),
      ]);
      path.push(path[0]);
      ring.features.push({
        type: "Feature",
        properties: {},
        geometry: { type: "Polygon", coordinates: [path] },
      });
    }
    const source = map.getSource<GeoJSONSource>("radius");
    if (source) source.setData(ring);
    else {
      map.addSource("radius", { type: "geojson", data: ring });
      map.addLayer(
        {
          id: "radius-line",
          type: "line",
          source: "radius",
          paint: {
            "line-width": 2,
            "line-dasharray": [3, 2],
            "line-color": MAP_COLORS.parking,
          },
        },
        "nearby",
      );
    }
    if (selected) {
      const dy = radius / 111320;
      const dx = dy / Math.cos((selected.lat * Math.PI) / 180);
      const bounds = new LngLatBounds([
        selected.lng - dx,
        selected.lat - dy,
        selected.lng + dx,
        selected.lat + dy,
      ]);
      map.fitBounds(bounds, { padding: 44, duration: 0 });
    } else {
      const bounds = new LngLatBounds();
      for (const t of targets) bounds.extend([t.lng, t.lat]);
      map.fitBounds(bounds, { padding: 32, maxZoom: 16, duration: 0 });
    }
  }, [map, targets, selected, radius]);
  return <MapCanvas {...canvas} />;
}
