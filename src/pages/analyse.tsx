import Link from "next/link";
import type { GetStaticProps } from "next";
import Head from "next/head";
import { useRouter } from "next/router";
import { loadDestinations } from "@/lib/osm/loadDestinations";
import { MethodNote } from "@/components/MethodNote";
import { getOsmData } from "@/lib/osmDataCache";
import {
  generateSupplyAnalysis,
  coverageAt,
  type SupplyEntry,
} from "@/lib/osm/regionMetrics";
import { PEER_GROUPS, type PeerGroup } from "@/lib/osm/peerGroups";
import { accessDescription } from "@/lib/osm/labels";
import { median, de } from "@/lib/math";
import { writeRegionShapes } from "@/lib/mapDataWriter";
import { useJson } from "@/lib/map/useJson";
import { MAP_DATA_URL, type MapParking } from "@/models/map-parking";
import DataTable, { type Column } from "@/components/DataTable";
import { PageHeader } from "@/components/PageHeader";
import { SectionHeader } from "@/components/SectionHeader";
import { DEFAULT_RADIUS, RADII } from "@/lib/osm/destinations";
import SupplyMap from "@/components/SupplyMap";

function Sites({ name }: { name: string }) {
  const router = useRouter();
  const { basePath, query } = router;
  const { data, failed } = useJson<MapParking[]>(basePath + MAP_DATA_URL, true);
  const mode =
    typeof query.dach === "string" &&
    ["open", "covered", "unknown"].includes(query.dach)
      ? query.dach
      : "all";
  const ride = query.br === "1" || query.umstieg === "1";
  const missing = query.fehlt === "1";
  function update(key: string, value: string) {
    const next = { ...query };
    if (value) next[key] = value;
    else delete next[key];
    void router.replace({ pathname: router.pathname, query: next }, undefined, {
      shallow: true,
      scroll: false,
    });
  }
  if (!data)
    return (
      <p role="status">
        {failed
          ? "Standorte konnten nicht geladen werden."
          : "Standorte werden geladen …"}
      </p>
    );
  const sites = data
    .filter(
      (p) =>
        p.region === name &&
        (mode === "all" || p.equipment === mode) &&
        (!ride || p.bikeRide) &&
        (!missing || !p.capacityTagged),
    )
    .sort((a, b) => b.capacity - a.capacity)
    .map((p) => ({
      location: p.name || p.operator || `${p.lat}° N, ${p.lng}° O`,
      url: `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=19/${p.lat}/${p.lng}`,
      lat: p.lat,
      lng: p.lng,
      type: p.type,
      access: accessDescription(p.access),
      capacity: p.capacityTagged ? p.capacity : "—",
      roof: p.covered ? "Ja" : p.equipment === "open" ? "Nein" : "Unklar",
      ride: p.bikeRide ? "Ja" : "—",
    }));
  const columns: Column<(typeof sites)[number]>[] = [
    {
      key: "location",
      label: "Standort",
      type: "text",
      render: (r) => (
        <a className="kern-link" href={r.url}>
          {r.location}
        </a>
      ),
    },
    { key: "capacity", label: "Plätze", type: "bar" },
    { key: "access", label: "Zugang", type: "text" },
    { key: "roof", label: "Dach", type: "text" },
    { key: "ride", label: "Bike+Ride", type: "text" },
    { key: "type", label: "Bauart", type: "text" },
  ];
  return (
    <>
      <fieldset className="app-filter" aria-label="Standorte filtern">
        {[
          ["all", "Alle"],
          ["covered", "Überdacht"],
          ["open", "Ohne Dach"],
          ["unknown", "Dach unklar"],
        ].map(([key, label]) => (
          <button
            type="button"
            className="app-chip"
            key={key}
            aria-pressed={mode === key}
            onClick={() => update("dach", key === "all" ? "" : key)}
          >
            {label}
          </button>
        ))}
      </fieldset>
      <div className="app-options">
        {query.umstieg !== "1" && (
          <label>
            <input
              type="checkbox"
              checked={ride}
              onChange={() => update("br", ride ? "" : "1")}
            />{" "}
            Nur Bike+Ride
          </label>
        )}
        <label>
          <input
            type="checkbox"
            checked={missing}
            onChange={() => update("fehlt", missing ? "" : "1")}
          />{" "}
          Nur ohne Platzzahl
        </label>
      </div>
      {sites.length ? (
        <DataTable
          key={mode + ride + missing}
          csvName={`Anlagen-${name}`}
          csvExtra={(r) => ({
            Ort: name,
            Breitengrad: r.lat,
            Längengrad: r.lng,
            Karte: r.url,
          })}
          data={sites}
          columns={columns}
          id="sites"
          ariaLabel={`Standorte in ${name}`}
        />
      ) : (
        <p role="status">Für diese Auswahl sind keine Anlagen erfasst.</p>
      )}
      <p className="app-footnote">
        Der Standort öffnet die Anlage in OpenStreetMap. „—“ bedeutet, dass
        keine Platzzahl vorliegt oder die Anlage nicht als Bike+Ride
        gekennzeichnet ist.
      </p>
    </>
  );
}

interface AnalyseProps {
  supply: SupplyEntry[];
}

function CoverageBar({
  value,
  reference,
}: {
  value: number | null;
  reference?: number;
}) {
  if (value === null) return "—";
  return (
    <span className="app-coverage">
      <span aria-hidden="true">
        <span style={{ width: `${value}%` }} />
        {reference !== undefined && <i style={{ left: `${reference}%` }} />}
      </span>
      {de(value)} %
    </span>
  );
}

function RideComparison({
  rows,
  group,
}: {
  rows: SupplyEntry[];
  group: PeerGroup;
}) {
  const data = rows
    .filter((r) => r.ride.facilities)
    .map(({ name, ride }) => ({
      name,
      facilities: ride.facilities,
      capacity: ride.facilities === ride.missing ? "—" : ride.capacity,
      missing: ride.missing,
    }))
    .sort((a, b) => (Number(b.capacity) || 0) - (Number(a.capacity) || 0));
  return (
    <>
      <p className="app-muted">
        Nur als Bike+Ride gekennzeichnete Anlagen. Ein Strich steht für fehlende
        Platzzahlen.
      </p>
      {data.length ? (
        <DataTable
          key={group}
          id="rides"
          ariaLabel="Bike+Ride nach Ort"
          data={data}
          columns={[
            {
              key: "name",
              label: group === "stadt" ? "Stadtteil" : "Gemeinde",
              type: "text",
              render: (r) => (
                <Link
                  className="kern-link"
                  href={{
                    pathname: "/analyse",
                    query: { ort: r.name, umstieg: "1", br: "1" },
                  }}
                  shallow
                >
                  {r.name}
                </Link>
              ),
            },
            {
              key: "capacity",
              label: "Plätze",
              type: "number",
              render: (r) => (
                <>
                  {typeof r.capacity === "number" ? de(r.capacity) : "—"}
                  {r.missing > 0 && r.missing < r.facilities && (
                    <small className="app-incomplete">teilweise erfasst</small>
                  )}
                </>
              ),
            },
            { key: "facilities", label: "Anlagen", type: "number" },
          ]}
          csvExtra={(r) => ({ "Anlagen ohne Platzzahl": r.missing })}
          csvName={`Bike+Ride-${group}`}
        />
      ) : (
        <p>Keine Bike+Ride-Anlagen erfasst.</p>
      )}
      <Link className="kern-link" href="/karte?ansicht=ride">
        Bike+Ride auf der Karte
      </Link>
    </>
  );
}

export default function Analyse({ supply }: AnalyseProps) {
  const router = useRouter();
  const { query } = router;
  const selected = supply.find((r) => r.name === query.ort);
  const group: PeerGroup =
    selected?.group ?? (query.gruppe === "umland" ? "umland" : "stadt");
  const ride = query.umstieg === "1";
  const map = query.karte === "1";
  const radius =
    RADII.find((r) => String(r) === query.radius) ?? DEFAULT_RADIUS;
  const categories = Array.from(
    new Set(supply.flatMap((r) => Object.keys(r.categories))),
  ).sort((a, b) => a.localeCompare(b, "de"));
  const category = categories.find((c) => c === query.art) ?? "";
  const rows = supply.filter(
    (r) =>
      r.group === group &&
      (!ride || !selected || r.ride.facilities || r === selected),
  );
  const stock = ride ? selected?.ride : selected;
  const current = {
    gruppe: group,
    ...(ride
      ? { umstieg: "1" }
      : {
          ...(category ? { art: category } : {}),
          radius: String(radius),
          ...(map ? { karte: "1" } : {}),
        }),
  };
  function change(values: Record<string, string | undefined>) {
    const next: Record<string, string | undefined> = {
      ...current,
      ort: selected?.name,
      ...values,
    };
    for (const key of Object.keys(next)) if (!next[key]) delete next[key];
    void router.push(
      {
        pathname: "/analyse",
        query: next,
      },
      undefined,
      { shallow: true, scroll: false },
    );
  }
  const data = rows
    .map((r) => ({ ...r, ...coverageAt(r, category, radius) }))
    .sort((a, b) => b.gaps - a.gaps || b.targets - a.targets);
  const values = data.flatMap((r) => (r.coverage === null ? [] : [r.coverage]));
  const reference = values.length ? median(values) : undefined;
  const local = data.find((r) => r.name === selected?.name);
  const area = group === "stadt" ? "Stadtteil" : "Gemeinde";
  const title =
    selected?.name ?? (ride ? "Bike+Ride nach Ort" : "Ortsvergleich");
  const locationQuery = {
    ort: selected?.name,
    art: category || undefined,
    radius,
  };
  const overview = { pathname: "/analyse", query: current };
  const columns: Column<(typeof data)[number]>[] = [
    {
      key: "name",
      label: area,
      type: "text",
      render: (r) => (
        <Link
          className="kern-link"
          href={{ pathname: "/analyse", query: { ...current, ort: r.name } }}
          shallow
        >
          {r.name}
        </Link>
      ),
    },
    {
      key: "coverage",
      label: "Mit Anlage (%)",
      type: "number",
      render: (r) => <CoverageBar value={r.coverage} reference={reference} />,
    },
    {
      key: "gaps",
      label: "Ohne Anlage",
      type: "number",
      sortValue: (r) => (r.targets ? r.gaps : null),
      render: (r) => (r.targets ? `${r.gaps} von ${r.targets}` : "—"),
    },
  ];
  return (
    <>
      <Head>
        <title>{title} – Fahrradparken Karlsruhe</title>
      </Head>
      <div className="app-page app-comparison">
        <PageHeader
          eyebrow={group === "stadt" ? "Karlsruhe" : "Umland"}
          title={title}
        >
          {!ride &&
            !selected &&
            "Wie viele Ziele haben eine Abstellanlage in der Nähe?"}
        </PageHeader>
        <section className="app-section" aria-label="Auswahl und Ergebnisse">
          {selected && (
            <div>
              <Link className="kern-link" shallow href={overview}>
                ← Zurück zum {ride ? "Bike+Ride-Vergleich" : "Ortsvergleich"}
              </Link>
            </div>
          )}
          <div className="app-chooser">
            {selected ? (
              <label className="app-location kern-label">
                {area}
                <select
                  value={selected.name}
                  onChange={(e) =>
                    change({ ort: e.target.value, br: ride ? "1" : undefined })
                  }
                >
                  {rows.map((r) => (
                    <option key={r.name}>{r.name}</option>
                  ))}
                </select>
              </label>
            ) : (
              <fieldset className="app-filter">
                <legend className="kern-label">Gebiet</legend>
                {PEER_GROUPS.map((g) => (
                  <button
                    type="button"
                    className="app-chip"
                    key={g}
                    aria-pressed={group === g}
                    onClick={() => change({ gruppe: g })}
                  >
                    {g === "stadt" ? "Stadt Karlsruhe" : "Umland"}
                  </button>
                ))}
              </fieldset>
            )}
            {!ride && (
              <>
                <label className="app-location kern-label">
                  Ziele
                  <select
                    value={category}
                    onChange={(e) =>
                      change({ art: e.target.value || undefined })
                    }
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
                      key={r}
                      type="button"
                      className="app-chip"
                      aria-pressed={r === radius}
                      onClick={() => change({ radius: String(r) })}
                    >
                      {r} m
                    </button>
                  ))}
                </fieldset>
              </>
            )}
          </div>
          {ride ? (
            !selected && <RideComparison group={group} rows={rows} />
          ) : (
            <>
              <div className="app-compare-line">
                <p aria-live="polite">
                  {reference !== undefined ? (
                    <>
                      <strong>Median {de(reference)} %</strong> ·{" "}
                      {values.length}{" "}
                      {group === "stadt" ? "Stadtteile" : "Gemeinden"} mit Daten
                    </>
                  ) : (
                    "Keine Ziele dieser Art erfasst."
                  )}
                </p>
                {!selected && (
                  <fieldset className="app-filter" aria-label="Darstellung">
                    <button
                      type="button"
                      className="app-chip"
                      aria-pressed={!map}
                      onClick={() => change({ karte: undefined })}
                    >
                      Tabelle
                    </button>
                    <button
                      type="button"
                      className="app-chip"
                      aria-pressed={map}
                      onClick={() => change({ karte: "1" })}
                    >
                      Karte
                    </button>
                  </fieldset>
                )}
              </div>
              {local ? (
                local.targets ? (
                  <>
                    <div className="app-local-result">
                      <strong>
                        {local.targets - local.gaps} von {local.targets} Zielen
                        mit Anlage in {radius} m
                      </strong>
                      <CoverageBar
                        value={local.coverage}
                        reference={reference}
                      />
                      <div className="app-options">
                        <Link
                          className="kern-link"
                          href={{
                            pathname: "/standorte",
                            query: {
                              ...locationQuery,
                              luecken: local.gaps ? "1" : undefined,
                            },
                          }}
                        >
                          {local.gaps
                            ? `${local.gaps} ${local.gaps === 1 ? "Ziel" : "Ziele"} ohne Anlage ansehen`
                            : "Alle Ziele auf der Karte ansehen"}
                        </Link>
                        <Link
                          className="kern-link"
                          href={{
                            pathname: "/standorte",
                            query: { ...locationQuery, modus: "einzige" },
                          }}
                        >
                          Gemeinsame Anlagen prüfen
                        </Link>
                      </div>
                    </div>
                    {!category && <Breakdown entry={local} radius={radius} />}
                  </>
                ) : (
                  <p role="status">
                    Für diese Auswahl sind in {local.name} keine Ziele erfasst.
                  </p>
                )
              ) : map ? (
                <SupplyMap group={group} rows={data} radius={radius} />
              ) : (
                <DataTable
                  key={group + radius + category}
                  data={data}
                  columns={columns}
                  id="supply"
                  ariaLabel="Abdeckung nach Ort"
                  csvName={`Ortsvergleich-${group}-${category || "alle"}-${radius}m`}
                  csvExtra={(r) => ({
                    "Ziele gesamt": r.targets,
                    Zielart: category || "Alle",
                    "Umkreis (m)": radius,
                    Anlagen: r.facilities,
                    "Plätze im Ort":
                      r.missing === r.facilities ? "" : r.capacity,
                    "Anlagen ohne Platzzahl": r.missing,
                    Einwohner: r.population ?? "",
                    "Plätze je 1.000 Einwohner": r.perThousand ?? "",
                  })}
                />
              )}
              <p className="app-footnote">
                Es zählt die Luftlinie, auch über Ortsgrenzen hinweg. Ein Strich
                bedeutet, dass keine Ziele erfasst sind. Bei wenigen Zielen kann
                eine einzelne Anlage den Anteil stark verändern. Auch
                Kundenparkplätze zählen. Lücken in OpenStreetMap können das
                Ergebnis verzerren.
              </p>
            </>
          )}
        </section>
        {selected && stock ? (
          <section className="app-section" aria-labelledby="local">
            <SectionHeader
              id="local"
              title={ride ? "Bike+Ride" : "Anlagen im Ort"}
            >
              {stock.facilities} Anlagen insgesamt ·{" "}
              {stock.facilities > stock.missing
                ? `${de(stock.capacity)} erfasste Plätze`
                : "Platzzahl unbekannt"}{" "}
              · {stock.missing} Anlagen ohne Platzzahl
            </SectionHeader>
            <MethodNote
              key={selected.name + ride}
              title="Standorte, Zugang und CSV"
              initiallyOpen={Boolean(
                ride || query.br || query.dach || query.fehlt,
              )}
            >
              <Sites name={selected.name} />
            </MethodNote>
          </section>
        ) : (
          <div>
            <Link
              className="kern-link"
              shallow
              href={{
                pathname: "/analyse",
                query: { gruppe: group, ...(ride ? {} : { umstieg: "1" }) },
              }}
            >
              {ride
                ? "Zur Abdeckung nach Ort"
                : "Bike+Ride nach Ort vergleichen"}
            </Link>
          </div>
        )}
      </div>
    </>
  );
}

function Breakdown({ entry, radius }: { entry: SupplyEntry; radius: number }) {
  const rows = Object.keys(entry.categories)
    .map((art) => ({ art, ...coverageAt(entry, art, radius) }))
    .sort((a, b) => b.gaps - a.gaps || b.targets - a.targets);
  return (
    <>
      <SectionHeader id="categories" title="Abdeckung nach Zielart">
        Die Links öffnen die jeweiligen Ziele in der Standortsuche.
      </SectionHeader>
      <DataTable
        id="categories-table"
        ariaLabel="Abdeckung nach Zielart"
        data={rows}
        columns={[
          {
            key: "art",
            label: "Zielart",
            type: "text",
            render: (r) => (
              <Link
                className="kern-link"
                href={{
                  pathname: "/standorte",
                  query: {
                    ort: entry.name,
                    radius,
                    art: r.art,
                    luecken: r.gaps ? "1" : undefined,
                  },
                }}
              >
                {r.art}
              </Link>
            ),
          },
          {
            key: "coverage",
            label: "Mit Anlage (%)",
            type: "number",
            render: (r) => <CoverageBar value={r.coverage} />,
          },
          {
            key: "gaps",
            label: "Ohne Anlage",
            type: "number",
            render: (r) => `${r.gaps} von ${r.targets}`,
          },
        ]}
        csvName={`Zielarten-${entry.name}-${radius}m`}
        csvExtra={(r) => ({ "Ziele gesamt": r.targets })}
      />
    </>
  );
}
export const getStaticProps: GetStaticProps<AnalyseProps> = async () => {
  const { parkings, regions, districts } = getOsmData();
  const supply = generateSupplyAnalysis(
    parkings,
    regions,
    loadDestinations(districts).targets,
  );
  writeRegionShapes(supply, districts);
  return { props: { supply } };
};
