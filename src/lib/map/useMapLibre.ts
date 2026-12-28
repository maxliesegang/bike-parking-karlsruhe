import { useCallback, useState } from "react";
import {
  AttributionControl,
  NavigationControl,
  Map as MaplibreMap,
  setWorkerUrl,
} from "maplibre-gl";
import {
  KARLSRUHE_CENTER,
  KARLSRUHE_ZOOM,
  MAP_ATTRIBUTION,
  MAP_STYLE_URL,
} from "./maplibre";

// MapLibre derives its worker's URL from its own `import.meta.url`, which is not
// an http URL once bundled. `new URL(..., import.meta.url)` makes the bundler
// emit the worker as an asset and yields its final, basePath-aware address.
setWorkerUrl(
  new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href,
);

/**
 * Creates the Karlsruhe base map as soon as its container element mounts and
 * exposes it once the style is loaded — i.e. once sources and layers may be
 * added. Because it is a callback ref rather than an effect, the map is built
 * whenever the container appears, no matter how long the component renders a
 * loading state first.
 */
export function useMapLibre() {
  const [map, setMap] = useState<MaplibreMap | null>(null);

  const [failed, setFailed] = useState(false);
  const containerRef = useCallback((container: HTMLDivElement) => {
    setFailed(false);
    let instance: MaplibreMap;
    try {
      instance = new MaplibreMap({
        container,
        style: MAP_STYLE_URL,
        center: KARLSRUHE_CENTER,
        zoom: KARLSRUHE_ZOOM,
        attributionControl: false,
        cooperativeGestures: true,
        locale: {
          "Map.Title": "Karte",
          "Popup.Close": "Schließen",
          "AttributionControl.ToggleAttribution":
            "Quellen ein- oder ausblenden",
          "NavigationControl.ZoomIn": "Vergrößern",
          "NavigationControl.ZoomOut": "Verkleinern",
          "CooperativeGesturesHandler.MobileHelpText":
            "Mit zwei Fingern die Karte verschieben",
          "CooperativeGesturesHandler.MacHelpText": "Mit ⌘ und Scrollen zoomen",
          "CooperativeGesturesHandler.WindowsHelpText":
            "Mit Strg und Scrollen zoomen",
        },
      });
    } catch {
      // WebGL can be unavailable even when the map data loaded.
      setFailed(true);
      return;
    }

    instance.addControl(
      new AttributionControl({
        compact: true,
        customAttribution: MAP_ATTRIBUTION,
      }),
    );

    instance.addControl(
      new NavigationControl({ showCompass: false }),
      "top-right",
    );
    // Tile errors after startup should never obscure an interactive map.
    const fail = () => setFailed(true);
    instance.on("error", fail);
    instance.once("style.load", () => {
      instance.off("error", fail);
      setFailed(false);
      setMap(instance);
    });

    return () => {
      setMap(null);
      instance.off("error", fail);
      instance.remove();
    };
  }, []);

  return { containerRef, map, failed };
}
