import { useEffect, useRef } from "react";
import maplibregl, { type Popup } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  MAP_COLORS,
  MAP_LABEL_FONT,
  bindPointPopup,
  ensurePointSource,
  escapeHtml,
  popupHtml,
} from "@/lib/map/maplibre";
import { useMapLibre } from "@/lib/map/useMapLibre";
import type { TopFacility } from "@/lib/osm/analytics";

const SOURCE_ID = "facilities";
const CIRCLE_LAYER_ID = "facility-circles";

/** Zoom the map goes to when a table row picks one facility out of the list. */
const FOCUS_ZOOM = 16;

function facilityPopup(f: TopFacility): string {
  const badges: string[] = [];
  if (f.covered) badges.push("überdacht");
  if (f.fee) badges.push("kostenpflichtig");

  return popupHtml([
    `<strong>#${f.rank} ${escapeHtml(f.name)}</strong>`,
    escapeHtml(`${f.type} · ${f.capacity} Stellplätze`),
    escapeHtml(f.region || "außerhalb der Stadtteile"),
    badges.length > 0 && escapeHtml(badges.join(" · ")),
  ]);
}

export default function TopFacilitiesMapInner({
  facilities,
  selected,
}: {
  facilities: TopFacility[];
  selected?: TopFacility | null;
}) {
  const { containerRef, map } = useMapLibre();
  // The click popup, reused when a table row opens the same bubble.
  const popupRef = useRef<Popup | null>(null);

  useEffect(() => {
    if (!map || facilities.length === 0) return;

    // Layers and handlers are wired up together with the source; a later data
    // change only refreshes the source.
    if (ensurePointSource(map, SOURCE_ID, facilities)) {
      map.addLayer({
        id: CIRCLE_LAYER_ID,
        type: "circle",
        source: SOURCE_ID,
        paint: {
          "circle-color": MAP_COLORS.attention,
          "circle-radius": 13,
          "circle-stroke-width": 2,
          "circle-stroke-color": MAP_COLORS.onColor,
        },
      });

      map.addLayer({
        id: "facility-labels",
        type: "symbol",
        source: SOURCE_ID,
        layout: {
          "text-field": ["to-string", ["get", "rank"]],
          "text-font": MAP_LABEL_FONT,
          "text-size": 13,
        },
        paint: { "text-color": MAP_COLORS.onColor },
      });

      popupRef.current = bindPointPopup<TopFacility>(
        map,
        CIRCLE_LAYER_ID,
        facilityPopup,
      );
    }

    const bounds = new maplibregl.LngLatBounds();
    facilities.forEach((f) => {
      bounds.extend([f.lng, f.lat]);
    });
    map.fitBounds(bounds, { padding: 40 });
  }, [map, facilities]);

  // Picking a row in the table flies to that anlage and opens its popup, so
  // the two halves of the section stay one view of the same list.
  useEffect(() => {
    if (!map || !selected) return;

    map.flyTo({
      center: [selected.lng, selected.lat],
      zoom: Math.max(map.getZoom(), FOCUS_ZOOM),
      speed: 1.2,
    });
    popupRef.current
      ?.setLngLat([selected.lng, selected.lat])
      .setHTML(facilityPopup(selected))
      .addTo(map);
  }, [map, selected]);

  // The selected marker is drawn apart from the other nineteen; without it the
  // reader has to match the rank label to know which circle they landed on.
  useEffect(() => {
    if (!map?.getLayer(CIRCLE_LAYER_ID)) return;
    map.setPaintProperty(
      CIRCLE_LAYER_ID,
      "circle-color",
      selected
        ? [
            "case",
            ["==", ["get", "rank"], selected.rank],
            MAP_COLORS.accent,
            MAP_COLORS.attention,
          ]
        : MAP_COLORS.attention,
    );
    map.setPaintProperty(
      CIRCLE_LAYER_ID,
      "circle-radius",
      selected ? ["case", ["==", ["get", "rank"], selected.rank], 17, 13] : 13,
    );
  }, [map, selected]);

  return (
    <div ref={containerRef} className="app-map-canvas app-map-canvas--side" />
  );
}
