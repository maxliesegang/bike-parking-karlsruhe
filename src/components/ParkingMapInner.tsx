import { useEffect } from "react";
import { useRouter } from "next/router";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  closeMapPopup,
  KARLSRUHE_CENTER,
  KARLSRUHE_ZOOM,
} from "@/lib/map/maplibre";
import { MapCanvas } from "./MapCanvas";
import { useMapLibre } from "@/lib/map/useMapLibre";
import { useJson } from "@/lib/map/useJson";
import {
  MAP_VIEWS,
  VIEW_META,
  addCoverageLayers,
  addParkingLayers,
  setActiveView,
} from "@/lib/map/parkingLayers";
import { MapLegend } from "@/components/MapLegend";
import { type MapParking, MAP_DATA_URL } from "@/models/map-parking";
import { type CoverageGrid, COVERAGE_DATA_URL } from "@/models/coverage";

export default function ParkingMapInner() {
  const router = useRouter();
  const { basePath } = router;
  const canvas = useMapLibre();
  const { map } = canvas;
  const view = MAP_VIEWS.find((v) => v === router.query.ansicht) ?? "anlagen";
  const { data: parkings, failed } = useJson<MapParking[]>(
    `${basePath}${MAP_DATA_URL}`,
    true,
  );

  const { data: coverage, failed: coverageFailed } = useJson<CoverageGrid>(
    `${basePath}${COVERAGE_DATA_URL}`,
    view === "erreichbarkeit",
  );

  useEffect(() => {
    if (!map || !parkings) return;
    addParkingLayers(map, parkings);
    if (coverage) addCoverageLayers(map, coverage, parkings);
    closeMapPopup(map);
    setActiveView(
      map,
      view === "erreichbarkeit" && !coverage ? "anlagen" : view,
    );
  }, [map, parkings, coverage, view]);

  if (failed) {
    return (
      <div className="app-loading app-loading--large">
        <p className="app-muted">Kartendaten konnten nicht geladen werden.</p>
      </div>
    );
  }

  if (!parkings) {
    return (
      <div
        className="app-loading app-loading--large"
        role="status"
        aria-live="polite"
      >
        <div className="app-loading__content">
          <span
            className="kern-loader kern-loader--visible"
            aria-hidden="true"
          />
          <span>Kartendaten werden geladen.</span>
        </div>
      </div>
    );
  }

  const meta = VIEW_META[view];
  const waitingForCoverage = view === "erreichbarkeit" && !coverage;

  return (
    <div className="app-map">
      <fieldset className="app-filter" aria-label="Kartenansicht">
        {MAP_VIEWS.map((option) => (
          <button
            key={option}
            type="button"
            className="app-chip"
            aria-pressed={view === option}
            onClick={() => {
              void router.replace(
                { pathname: router.pathname, query: { ansicht: option } },
                undefined,
                { shallow: true, scroll: false },
              );
            }}
          >
            {VIEW_META[option].label}
          </button>
        ))}
      </fieldset>

      <p className="app-muted app-footnote" aria-live="polite">
        {waitingForCoverage
          ? coverageFailed
            ? "Das Raster konnte nicht geladen werden. Die Karte zeigt die Anlagen."
            : "Das Entfernungsraster wird geladen …"
          : meta.hint}
      </p>

      <div className="app-map-frame">
        <MapCanvas {...canvas} />
      </div>

      {!waitingForCoverage && meta.legend && (
        <MapLegend stops={meta.legend} caption={meta.legendCaption} />
      )}
      <div>
        <button
          type="button"
          className="app-chip"
          disabled={!map}
          onClick={() => {
            if (map) {
              closeMapPopup(map);
              map.jumpTo({
                center: KARLSRUHE_CENTER,
                zoom: KARLSRUHE_ZOOM,
                bearing: 0,
                pitch: 0,
              });
            }
          }}
        >
          Kartenausschnitt zurücksetzen
        </button>
      </div>
    </div>
  );
}
