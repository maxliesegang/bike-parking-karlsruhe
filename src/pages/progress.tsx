import type { GetStaticProps } from "next";
import Head from "next/head";
import { getOsmData } from "@/lib/osmDataCache";
import type { OsmSnapshot } from "@/lib/osmHistoryMapper";
import { buildHistoryYears, type HistoryYear } from "@/lib/osm/history";
import { PageHeader } from "@/components/PageHeader";
import { SectionHeader } from "@/components/SectionHeader";
import { MethodNote } from "@/components/MethodNote";
import HistoryChart from "@/components/HistoryChart";
import DataTable, { type Column } from "@/components/DataTable";

interface YearRow {
  Jahr: string;
  Anlagen: number;
  Stellplätze: number;
  platzDelta: number;
  anlagenDelta: number;
}

interface ProgressProps {
  history: OsmSnapshot[];
  yearRows: YearRow[];
}

const yearColumns: Column<YearRow>[] = [
  { key: "Jahr", label: "Jahr", type: "text" },
  { key: "Anlagen", label: "Anlagen", type: "number" },
  {
    key: "anlagenDelta",
    label: "Änderung Anlagen",
    type: "number",
    render: (r) => signed(r.anlagenDelta),
  },
  { key: "Stellplätze", label: "Stellplätze", type: "bar" },
  {
    key: "platzDelta",
    label: "Änderung Plätze",
    type: "number",
    render: (r) => signed(r.platzDelta),
  },
];

const de = (value: number) => value.toLocaleString("de-DE");
const signed = (value: number) => `${value > 0 ? "+" : ""}${de(value)}`;
const monthYear = (date: string) =>
  new Date(date).toLocaleDateString("de-DE", {
    month: "long",
    year: "numeric",
  });

function toYearRows(years: HistoryYear[]): YearRow[] {
  return [...years].reverse().map((y) => ({
    Jahr: y.partial ? `${y.year} (laufend)` : y.year,
    Anlagen: y.facilities,
    Stellplätze: y.capacity,
    platzDelta: y.capacityDelta,
    anlagenDelta: y.facilityDelta,
  }));
}

export default function Progress({ history, yearRows }: ProgressProps) {
  return (
    <>
      <Head>
        <title>Entwicklung — Fahrradparken Karlsruhe</title>
        <meta
          name="description"
          content="Entwicklung der erfassten Fahrrad-Stellplätze in Karlsruhe und Umgebung über die Zeit."
        />
      </Head>

      <div className="app-page">
        <PageHeader
          eyebrow="Karlsruhe und Umland"
          title="Entwicklung der Kartierung"
        >
          Die Zeitreihe umfasst auch nachgetragene Anlagen und korrigierte
          Platzzahlen. Wie viele Plätze neu gebaut wurden, lässt sich daraus
          nicht ablesen.
        </PageHeader>
        {yearRows.length > 0 && (
          <div>
            <a className="kern-link" href="#years-heading">
              Direkt zu den Jahresständen und zum CSV-Download
            </a>
          </div>
        )}
        <section className="app-section" aria-labelledby="history-heading">
          <SectionHeader id="history-heading" title="Einträge in OpenStreetMap">
            {history.length > 0 &&
              `${monthYear(history[0].date)} bis ${monthYear(history[history.length - 1].date)}`}
          </SectionHeader>
          <HistoryChart history={history} />
        </section>

        {yearRows.length > 0 && (
          <section className="app-section" aria-labelledby="years-heading">
            <SectionHeader id="years-heading" title="Jahresstände">
              Letzter erfasster Stand jedes Jahres. Die Änderung bezieht sich
              auf den letzten Stand des Vorjahres, im ersten Jahr auf die erste
              Erhebung.
            </SectionHeader>
            <DataTable
              data={yearRows}
              columns={yearColumns}
              id="historyYears"
              csvName="Jahresstaende-Fahrradparken"
              ariaLabel="Jahresstände der erfassten Stellplätze"
            />
          </section>
        )}

        <MethodNote title="Woher die Messpunkte kommen">
          <p>
            Die älteren Werte stammen aus der OpenStreetMap-Historie (ohsome).
            Seit der Umstellung auf monatliche Abfragen speichert die Anwendung
            den jeweiligen Stand der Kartierung.
          </p>
        </MethodNote>
      </div>
    </>
  );
}

export const getStaticProps: GetStaticProps<ProgressProps> = async () => {
  const { history } = getOsmData();
  const hasSeries = history.length >= 2;

  return {
    props: {
      history,
      yearRows: hasSeries ? toYearRows(buildHistoryYears(history)) : [],
    },
  };
};
