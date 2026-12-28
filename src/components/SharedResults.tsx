import { useMemo } from "react";
import { sharedFacilities, type Target } from "@/lib/osm/destinations";
import type { MapParking } from "@/models/map-parking";
import DataTable, { type Column } from "./DataTable";
import { MethodNote } from "./MethodNote";
import { de } from "@/lib/math";
import { TargetMap } from "./TargetMapLoader";

interface Props {
  targets: Target[];
  points: MapParking[];
  radius: number;
  selected?: Target;
  select: (id: string) => void;
}
export function SharedResults({
  targets,
  points,
  radius,
  selected,
  select,
}: Props) {
  const groups = useMemo(
    () => sharedFacilities(targets, points),
    [targets, points],
  );
  const current =
    groups.find((g) => selected && g.nearby.includes(selected)) ?? groups[0];
  const single = targets.filter((t) => t.facilities === 1).length;
  const options = targets.filter((t) => t.facilities > 1).length;
  const rows = groups.map(({ parking: p, nearby }) => ({
    id: nearby[0].id,
    region: p.region,
    names: nearby.map((d) => d.name).join(" · "),
    count: nearby.length,
    capacity: p.capacityTagged ? p.capacity : "—",
    type: p.type,
    lat: p.lat,
    lng: p.lng,
    access: !p.access
      ? "Unklar"
      : ["yes", "public", "permissive"].includes(p.access)
        ? "Allgemein"
        : "Eingeschränkt",
  }));
  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: "names",
      label: "Ziele",
      type: "text",
      render: (r) => (
        <button
          type="button"
          className="app-target-link"
          onClick={() => {
            select(r.id);
            document.getElementById("shared")?.focus();
          }}
        >
          {r.names}
        </button>
      ),
    },
    { key: "count", label: "Anzahl Ziele", type: "number" },
    { key: "region", label: "Ort der Anlage", type: "text" },
    { key: "capacity", label: "Plätze", type: "number" },
    { key: "access", label: "Zugang", type: "text" },
    { key: "type", label: "Bauart", type: "text" },
  ];
  const index = groups.indexOf(current);
  const row = rows[index];
  return (
    <>
      <section className="app-section" aria-label="Anlagen im Umkreis">
        <h2 className="kern-heading-large">
          Abstellmöglichkeiten im Umkreis von {radius} m
        </h2>{" "}
        <div className="app-distribution" aria-live="polite">
          {[
            [targets.length - single - options, "ohne Anlage"],
            [single, "mit einer Anlage"],
            [options, "mit mehreren Anlagen"],
          ].map(([n, label]) => (
            <div key={label}>
              <strong>{de(Number(n))}</strong> {n === 1 ? "Ziel" : "Ziele"}{" "}
              {label}
            </div>
          ))}
        </div>
        {current ? (
          <p className="app-muted">
            {de(groups.length)}{" "}
            {groups.length === 1 ? "Anlage ist" : "Anlagen sind"} für jeweils
            mindestens zwei Ziele die einzige Möglichkeit im Umkreis von{" "}
            {radius} m. Die Belegung ist unbekannt.
          </p>
        ) : (
          <p>
            Für mehrere Ziele zugleich ist hier keine Anlage die einzige im
            gewählten Umkreis. Wählen Sie eine andere Entfernung oder prüfen Sie
            die Lücken.
          </p>
        )}
      </section>
      {current && (
        <>
          <section
            id="shared"
            className="app-review"
            aria-label="Anlage prüfen"
            tabIndex={-1}
          >
            <div className="app-review-info">
              <div className="app-options">
                <button
                  type="button"
                  className="app-chip"
                  disabled={index === 0}
                  onClick={() => select(rows[index - 1].id)}
                >
                  Zurück
                </button>
                <span>
                  {index + 1} von {rows.length}
                </span>
                <button
                  type="button"
                  className="app-chip"
                  disabled={index === rows.length - 1}
                  onClick={() => select(rows[index + 1].id)}
                >
                  Weiter
                </button>
              </div>
              <h2 className="kern-heading-x-large">
                {row.region} ·{" "}
                {row.capacity === "—"
                  ? "Platzzahl fehlt"
                  : `${row.capacity} Plätze`}
              </h2>
              <p>
                {row.type} · Zugang {row.access.toLowerCase()}
              </p>
              <strong>Einzige Anlage in {radius} m für</strong>
              <ul>
                {current.nearby.map((t) => (
                  <li key={t.id}>
                    {t.name} · {t.nearest} m
                  </li>
                ))}
              </ul>
              <a
                className="kern-link"
                href={`https://www.openstreetmap.org/?mlat=${row.lat}&mlon=${row.lng}#map=19/${row.lat}/${row.lng}`}
              >
                Standort in OpenStreetMap
              </a>
            </div>
            <div className="app-map-frame">
              <TargetMap
                targets={current.nearby}
                points={points}
                selected={current.parking}
                radius={radius}
                onSelect={select}
              />
            </div>
          </section>
          <p className="app-footnote">
            Schwarz umrandet ist die Anlage. Grün markiert die zugehörigen
            Ziele, blau weitere Anlagen. Der Kreis zeigt {radius} m Luftlinie um
            die ausgewählte Anlage.
          </p>
          <MethodNote title="Alle Standorte und CSV">
            <DataTable
              data={rows}
              columns={columns}
              id="shared-list"
              ariaLabel="Anlagen für mehrere Ziele"
              csvName={`Gemeinsame-Anlagen-${radius}m`}
              csvExtra={(r) => ({ Breitengrad: r.lat, Längengrad: r.lng })}
            />
          </MethodNote>
        </>
      )}
      <MethodNote title="Was lässt sich daraus ableiten?">
        <p>
          Für jedes ausgewählte Ziel zählen alle kartierten Anlagen im Umkreis,
          auch Kundenparkplätze und Anlagen ohne Zugangsangabe. Die Liste zeigt
          nur Anlagen, die für mindestens zwei Ziele jeweils die einzige Option
          sind. Jede Anlage steht einmal in der Liste.
        </p>
        <p>
          Mehrere Ständer am selben Ort können einzeln erfasst sein. Eine
          Bäckerei zählt genauso wie eine Schule. Vor einer Erweiterung lohnt
          sich eine Zählung zu den jeweiligen Stoßzeiten.
        </p>
      </MethodNote>
    </>
  );
}
