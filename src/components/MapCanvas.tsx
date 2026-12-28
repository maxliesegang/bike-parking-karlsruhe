import { useState } from "react";
import type { useMapLibre } from "@/lib/map/useMapLibre";

export function MapCanvas({
  containerRef,
  map,
  failed,
}: ReturnType<typeof useMapLibre>) {
  const [attempt, setAttempt] = useState(0);
  return (
    <>
      <div key={attempt} ref={containerRef} className="app-map-canvas" />
      {!map && (
        <div className="app-map-status">
          <span role="status">
            {failed
              ? "Die Karte konnte nicht geladen werden."
              : "Karte wird geladen …"}
          </span>
          {failed && (
            <button
              type="button"
              className="app-chip"
              onClick={() => setAttempt((n) => n + 1)}
            >
              Karte erneut laden
            </button>
          )}
        </div>
      )}
    </>
  );
}
