import { useMemo, useCallback } from "react";
import { TargetMap } from "./TargetMapLoader";
import { SharedResults } from "./SharedResults";
import { PageHeader } from "./PageHeader";
import Link from "next/link";
import { useRouter } from "next/router";
import {
  candidateGroups,
  inspectTarget,
  DEFAULT_RADIUS,
  RADII,
  type Destination,
  type Target,
} from "@/lib/osm/destinations";
import {
  PEER_GROUP_LABEL,
  PEER_GROUPS,
  type PeerGroup,
} from "@/lib/osm/peerGroups";
import { useJson } from "@/lib/map/useJson";
import { MAP_DATA_URL, type MapParking } from "@/models/map-parking";
import { distanceM } from "@/lib/geoUtils";
import { percent } from "@/lib/math";
import { SectionHeader } from "./SectionHeader";
import { MethodNote } from "./MethodNote";
import DataTable, { type Column } from "./DataTable";
import { de } from "@/lib/math";

export interface ReachProps {
  places: { name: string; group: PeerGroup }[];
  date: string;
}

const status = (d: Target) =>
  !d.facilities
    ? "Keine Anlage"
    : d.restricted === d.facilities
      ? "Zugang eingeschränkt"
      : d.unknownAccess + d.restricted === d.facilities
        ? "Zugang unklar"
        : "Zugang bestätigt";
const url = (d: Destination) => `https://www.openstreetmap.org/${d.id}`;

export function Reach({ places, date }: ReachProps) {
  const router = useRouter();
  const { query, basePath } = router;
  const { data: points, failed } = useJson<MapParking[]>(
    basePath + MAP_DATA_URL,
    true,
  );
  const destinations = useJson<Destination[]>(
    `${basePath}/data/targets.json`,
    true,
  );
  const shared = query.modus === "einzige";
  const place = places.find((p) => p.name === query.ort);
  const group = place?.group ?? (query.ort === "umland" ? "umland" : "stadt");
  const radius =
    RADII.find((r) => String(r) === query.radius) ??
    (shared ? 50 : DEFAULT_RADIUS);
  const categories = useMemo(
    () => Array.from(new Set(destinations.data?.map((d) => d.category))).sort(),
    [destinations.data],
  );
  const category = categories.find((c) => c === query.art) ?? "";
  const scope = place?.name ?? group;
  const targets = useMemo(() => {
    if (!points || !destinations.data) return [];
    const names = new Set(
      places
        .filter((p) => (place ? p.name === place.name : p.group === group))
        .map((p) => p.name),
    );
    return destinations.data
      .filter(
        (d) => names.has(d.region) && (!category || d.category === category),
      )
      .map((d) => inspectTarget(d, points, radius));
  }, [places, place, group, category, points, destinations.data, radius]);
  const gaps = useMemo(() => targets.filter((d) => !d.facilities), [targets]);
  const clusters = useMemo(
    () => (shared ? [] : candidateGroups(gaps, radius)),
    [gaps, radius, shared],
  );
  const mapped = useMemo(() => new Set(points?.map((p) => p.region)), [points]);
  const selected = targets.find((d) => d.id === query.ziel);
  const update = useCallback(
    (key: string, value: string) => {
      const next = { ...router.query };
      if (key !== "radius" && key !== "luecken") delete next.ziel;
      if (key === "modus") {
        delete next.radius;
        delete next.luecken;
      }
      if (value) next[key] = value;
      else delete next[key];
      void router.replace(
        { pathname: router.pathname, query: next },
        undefined,
        {
          shallow: true,
          scroll: false,
        },
      );
    },
    [router],
  );
  const select = useCallback((id: string) => update("ziel", id), [update]);
  function focus(d: Target) {
    select(d.id);
    document.getElementById("target-map")?.focus({ preventScroll: true });
    document.getElementById("target-map")?.scrollIntoView({ block: "start" });
  }
  const gain = selected
    ? gaps.filter(
        (d) => distanceM(d.lng, d.lat, selected.lng, selected.lat) <= radius,
      ).length
    : 0;
  const covered = targets.length - gaps.length;
  const restricted = targets.filter(
    (d) => d.facilities && d.restricted === d.facilities,
  ).length;
  const onlyGaps = query.luecken === "1" && gaps.length > 0;
  const rows = (onlyGaps ? gaps : targets)
    .map((d) => ({
      ...d,
      access: status(d),
      spaces: d.facilities === d.missing ? "—" : d.capacity,
    }))
    .sort((a, b) => (b.nearest ?? 0) - (a.nearest ?? 0));
  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: "name",
      label: "Ziel",
      type: "text",
      render: (d) => (
        <button
          type="button"
          className="app-target-link"
          onClick={() => focus(d)}
        >
          {d.name}
        </button>
      ),
    },
    {
      key: "region",
      label: group === "stadt" ? "Stadtteil" : "Gemeinde",
      type: "text",
    },
    { key: "nearest", label: "Nächste Anlage (m)", type: "number" },
    { key: "facilities", label: `Anlagen in ${radius} m`, type: "number" },
    { key: "spaces", label: "Erfasste Plätze", type: "number" },
    { key: "access", label: "Zugang", type: "text" },
    { key: "category", label: "Art", type: "text" },
  ];
  return (
    <>
      <PageHeader
        eyebrow="Standortsuche"
        title={shared ? "Eine Anlage für mehrere Ziele" : "Lücken finden"}
      >
        {shared
          ? "Welche Anlage ist für mehrere Ziele die einzige im Umkreis? Hier lohnt sich eine Zählung zu den Stoßzeiten."
          : "Wo ist der Weg zum nächsten Fahrradständer weit? Die Vorschläge zeigen Orte für eine Begehung."}
      </PageHeader>
      <section className="app-section" aria-label="Abdeckung untersuchen">
        <fieldset className="app-filter" aria-label="Fragestellung">
          <button
            className="app-chip"
            type="button"
            aria-pressed={!shared}
            onClick={() => {
              if (shared) update("modus", "");
            }}
          >
            Lücken
          </button>
          <button
            className="app-chip"
            type="button"
            aria-pressed={shared}
            onClick={() => {
              if (!shared) update("modus", "einzige");
            }}
          >
            Einzige Anlage
          </button>
        </fieldset>
        <div className="app-chooser">
          <label className="app-location kern-label">
            Gebiet
            <select
              value={scope}
              onChange={(e) => update("ort", e.target.value)}
            >
              <option value="stadt">Stadt Karlsruhe</option>
              <option value="umland">Gesamtes Umland</option>
              {PEER_GROUPS.map((g) => (
                <optgroup key={g} label={PEER_GROUP_LABEL[g]}>
                  {places
                    .filter((p) => p.group === g)
                    .map((p) => (
                      <option key={p.name}>{p.name}</option>
                    ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="app-location kern-label">
            Ziele
            <select
              value={category}
              onChange={(e) => update("art", e.target.value)}
            >
              <option value="">Alle Zielarten</option>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <fieldset className="app-filter">
            <legend className="kern-label">Umkreis</legend>
            {RADII.map((r) => (
              <button
                type="button"
                key={r}
                className="app-chip"
                aria-pressed={radius === r}
                onClick={() => update("radius", String(r))}
              >
                {r} m
              </button>
            ))}
          </fieldset>
        </div>
        <div aria-live="polite">
          {failed || destinations.failed ? (
            <p>Die Standortdaten konnten nicht geladen werden.</p>
          ) : !points || !destinations.data ? (
            <p>Standorte werden geladen …</p>
          ) : targets.length ? (
            shared ? null : (
              <>
                <div className="app-reach">
                  <h2 className="kern-heading-large">
                    Anlage im Umkreis von {radius} m bei {de(covered)} von{" "}
                    {de(targets.length)}{" "}
                    {targets.length === 1 ? "Ziel" : "Zielen"}
                  </h2>
                  <div className="app-stock-bar" aria-hidden="true">
                    <span
                      className="app-stock-covered"
                      style={{ flex: covered }}
                    />
                    <span
                      className="app-stock-open"
                      style={{ flex: gaps.length }}
                    />
                  </div>
                  <div className="app-options">
                    <strong>
                      {de(percent(covered, targets.length))} % mit Anlage
                    </strong>
                    <strong>
                      {de(gaps.length)} {gaps.length === 1 ? "Ziel" : "Ziele"}{" "}
                      ohne Anlage
                    </strong>
                  </div>
                </div>
                <p className="app-footnote">
                  Luftlinie zum Zielpunkt in OpenStreetMap. Auch
                  Kundenparkplätze zählen mit.{" "}
                  {restricted > 0 && (
                    <>
                      Bei {restricted}{" "}
                      {restricted === 1 ? "Ziel gibt" : "Zielen gibt"} es im
                      Umkreis nur Anlagen mit eingeschränktem Zugang.{" "}
                    </>
                  )}
                  Ob Plätze frei sind, lässt sich vor Ort prüfen.
                </p>
              </>
            )
          ) : (
            <p>
              Für diese Auswahl sind keine Ziele erfasst. Wählen Sie eine andere
              Zielart oder ein größeres Gebiet.{" "}
              <button
                type="button"
                className="app-target-link"
                onClick={() => update(category ? "art" : "ort", "")}
              >
                {category
                  ? "Alle Zielarten anzeigen"
                  : "Stadt Karlsruhe anzeigen"}
              </button>
            </p>
          )}
        </div>
      </section>
      {points &&
        targets.length > 0 &&
        (shared ? (
          <SharedResults
            key={JSON.stringify([scope, category, radius])}
            targets={targets}
            points={points}
            radius={radius}
            selected={selected}
            select={select}
          />
        ) : (
          <>
            <section className="app-section" aria-labelledby="probe">
              <SectionHeader
                id="probe"
                title={
                  gaps.length
                    ? "Wo lohnt sich eine Begehung?"
                    : "Wie gut sind die Anlagen nutzbar?"
                }
              >
                {clusters.length
                  ? `Hier liegen mehrere Ziele ohne kartierte Anlage dicht beieinander. Wo stehen heute schon Räder? Gibt es Platz für Bügel in der Nähe der Eingänge?`
                  : gaps.length
                    ? "Die folgenden Ziele haben die weitesten Abstände zur nächsten kartierten Anlage. Prüfen Sie zuerst, ob am Eingang bereits Ständer vorhanden sind."
                    : "Für jedes ausgewählte Ziel ist eine Anlage in der Nähe erfasst. Sind zur Hauptverkehrszeit noch Plätze frei? Lassen sich die Rahmen anschließen?"}
              </SectionHeader>
              {gaps.length > 0 && (
                <div className="app-candidates">
                  {(clusters.length
                    ? clusters
                    : gaps
                        .slice()
                        .sort((a, b) => (b.nearest ?? 0) - (a.nearest ?? 0))
                        .slice(0, 3)
                        .map((center) => ({ center, nearby: [center] }))
                  ).map(({ center, nearby }) => (
                    <button
                      key={center.id}
                      type="button"
                      aria-pressed={selected?.id === center.id}
                      className="app-candidate"
                      onClick={() => focus(center)}
                    >
                      <span>
                        {center.region} ·{" "}
                        {nearby.length > 1
                          ? `${nearby.length} Ziele`
                          : center.category}
                      </span>
                      <strong>{center.name}</strong>
                      {!mapped.has(center.region) && (
                        <span>
                          Im gesamten Gebiet fehlt ein Eintrag für
                          Fahrradparken. Bestand prüfen.
                        </span>
                      )}
                      <span>
                        {nearby.length > 1
                          ? nearby
                              .filter((d) => d !== center)
                              .map((d) => d.name)
                              .join(" · ")
                          : `${de(center.nearest ?? 0)} m zur nächsten Anlage`}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              <div id="target-map" tabIndex={-1} className="app-section">
                {selected && (
                  <div className="app-context app-panel">
                    <strong>
                      {selected.name} · {selected.region}
                    </strong>
                    <span>
                      Nächste Anlage {de(selected.nearest ?? 0)} m entfernt
                    </span>
                    {selected.facilities > 0 && (
                      <span>
                        Anlagen in {radius} m: {selected.facilities} · Erfasste
                        Plätze: {selected.capacity} · Ohne Platzzahl:{" "}
                        {selected.missing} · {status(selected)}
                      </span>
                    )}
                    {!mapped.has(selected.region) && (
                      <span>
                        In {selected.region} sind keine Anlagen kartiert. Zuerst
                        den Bestand prüfen.
                      </span>
                    )}
                    {gain > 0 && (
                      <strong>
                        Mit einer Anlage an diesem Punkt hätten{" "}
                        {de(covered + gain)} statt {de(covered)} der{" "}
                        {de(targets.length)} ausgewählten Ziele eine Anlage im
                        Umkreis von {radius} m.
                      </strong>
                    )}
                    <a href={url(selected)} className="kern-link">
                      OpenStreetMap
                    </a>
                    <button
                      className="app-chip"
                      type="button"
                      onClick={() => select("")}
                    >
                      Alle Ziele auf der Karte
                    </button>
                  </div>
                )}
                <div className="app-map-frame">
                  <TargetMap
                    targets={targets}
                    selected={selected}
                    points={points}
                    radius={radius}
                    onSelect={select}
                  />
                </div>
                <div className="app-options app-key">
                  <span>Mit Anlage</span>
                  <span>Ohne Anlage</span>
                  <span>Abstellanlage beim Hineinzoomen</span>
                  {selected && <small>Gestrichelter Kreis · {radius} m</small>}
                </div>
              </div>
            </section>
            <MethodNote title="Zielliste und CSV" initiallyOpen={onlyGaps}>
              <section className="app-section" aria-labelledby="target-list">
                <SectionHeader id="target-list" title="Entfernungen nach Ziel">
                  Ein Klick auf den Namen zeigt das Ziel auf der Karte. Dieselbe
                  Anlage kann mehreren Zielen dienen. Die Platzzahlen dürfen
                  deshalb nicht addiert werden.
                </SectionHeader>
                {gaps.length > 0 && (
                  <div className="app-options">
                    <label>
                      <input
                        type="checkbox"
                        checked={onlyGaps}
                        onChange={() => update("luecken", onlyGaps ? "" : "1")}
                      />{" "}
                      Nur Ziele ohne Anlage im Umkreis
                    </label>
                  </div>
                )}
                <DataTable
                  key={JSON.stringify([scope, category, radius, onlyGaps])}
                  columns={columns}
                  data={rows}
                  id="targets"
                  ariaLabel="Abdeckung nach Ziel"
                  csvName={`Ziele-${scope}-${radius}m`}
                  csvExtra={(d) => ({
                    "Anlagen ohne Platzzahl": d.missing,
                    Breitengrad: d.lat,
                    Längengrad: d.lng,
                    Quelle: url(d),
                  })}
                />
              </section>
            </MethodNote>
          </>
        ))}
      {!shared && (
        <MethodNote title="Was zählt als Ziel und als Anlage?">
          <p>
            Die Auswahl umfasst benannte Alltagsziele in OpenStreetMap (Stand{" "}
            {new Date(date).toLocaleDateString("de-DE")}). Jedes Ziel zählt
            einmal, unabhängig von Besucherzahlen. Bei Flächen liegt der
            Messpunkt oft in der Mitte. Der tatsächliche Eingang kann deutlich
            näher oder weiter entfernt sein.
          </p>
          <p>
            Der Umkreis ist frei wählbar und kein Planungsstandard. Auch
            Kundenparkplätze und Anlagen ohne Zugangsangabe zählen. „Zugang
            bestätigt“ bedeutet, dass mindestens eine Anlage als allgemein
            zugänglich eingetragen ist. „—“ bedeutet, dass keine Platzzahl
            bekannt ist.
          </p>
          <p>
            Fehlende Einträge können Lücken vortäuschen. Die Vorschläge bündeln
            bis zu drei Gruppen von Zielen ohne Anlage. Zuerst wird der
            Zielpunkt mit den meisten solchen Zielen im Umkreis ausgewählt.
            Bereits berücksichtigte Ziele zählen bei der nächsten Auswahl nicht
            erneut.
          </p>
        </MethodNote>
      )}
      <div className="app-options">
        <Link
          className="kern-link"
          href={{
            pathname: "/analyse",
            query: {
              ...(place ? { ort: place.name } : { gruppe: group }),
              radius,
              art: category || undefined,
            },
          }}
        >
          {place ? `Anlagen in ${place.name}` : "Zum Ortsvergleich"}
        </Link>
        <Link className="kern-link" href="/karte?ansicht=erreichbarkeit">
          Entfernungskarte
        </Link>
      </div>
    </>
  );
}
