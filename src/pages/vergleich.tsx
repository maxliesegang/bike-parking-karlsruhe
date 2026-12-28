import type { GetStaticProps } from "next";
import Link from "next/link";
import Head from "next/head";
import { getOsmData } from "@/lib/osmDataCache";
import { getAbstellanlagen } from "@/lib/staticDataCache";

import { PageHeader } from "@/components/PageHeader";
import { SectionHeader } from "@/components/SectionHeader";

interface Entry {
  category: string;
  osm: number;
  city: number;
}
export default function Vergleich({ comparison }: { comparison: Entry[] }) {
  return (
    <>
      <Head>
        <title>Quellenvergleich – Fahrradparken Karlsruhe</title>
      </Head>
      <div className="app-page">
        <PageHeader
          eyebrow="Quellenvergleich"
          title="Fahrradparken im Stadtgebiet"
        >
          OpenStreetMap (OSM) und die Stadt Karlsruhe erfassen Abstellanlagen
          getrennt. Beide Verzeichnisse können mehrere Ständer am selben Ort
          unterschiedlich zusammenfassen.
        </PageHeader>
        <section
          className="app-section app-section--narrow"
          aria-labelledby="count-heading"
        >
          <SectionHeader id="count-heading" title="Bestand nach Quelle">
            In die Summe gehen nur bekannte Platzzahlen ein. OpenStreetMap
            enthält auch Kundenparkplätze.
          </SectionHeader>
          {comparison.length ? (
            <div className="app-table-frame">
              <table
                className="kern-table kern-table--striped kern-table--small"
                id="vergleich"
                aria-label="Bestand im Stadtgebiet Karlsruhe"
              >
                <thead>
                  <tr className="kern-table__row">
                    <th className="kern-table__header" scope="col">
                      Bestand
                    </th>
                    <th className="kern-table__header" scope="col">
                      <abbr title="OpenStreetMap">OSM</abbr>
                    </th>
                    <th className="kern-table__header" scope="col">
                      Stadt
                    </th>
                  </tr>
                </thead>
                <tbody className="kern-table__body">
                  {comparison.map((r) => (
                    <tr key={r.category} className="kern-table__row">
                      <th className="kern-table__cell" scope="row">
                        {r.category}
                      </th>
                      <td className="kern-table__cell">
                        {r.osm.toLocaleString("de-DE")}
                      </td>
                      <td className="kern-table__cell">
                        {r.city.toLocaleString("de-DE")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>Für Karlsruhe liegen keine städtischen Einträge vor.</p>
          )}
          <p>
            Wie viele Standorte in einem Verzeichnis fehlen, zeigt erst ein
            Abgleich der Adressen und Koordinaten.
          </p>
          <div>
            <Link className="kern-link" href="/about#city-heading">
              Zum städtischen Datensatz und zur Lizenz
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}

export const getStaticProps: GetStaticProps<{
  comparison: Entry[];
}> = async () => {
  const osm = getOsmData().parkings.filter((p) => p.regionLevel !== 8);
  const city = (await getAbstellanlagen()).filter(
    (a) => a.gemeinde === "Karlsruhe",
  );
  return {
    props: {
      comparison: city.length
        ? [
            { category: "Anlagen", osm: osm.length, city: city.length },
            {
              category: "Davon mit mindestens einem erfassten Platz",
              osm: osm.filter((p) => p.capacity > 0).length,
              city: city.filter((a) => a.stellplaetze > 0).length,
            },
            {
              category: "Erfasste Stellplätze",
              osm: osm.reduce((sum, p) => sum + p.capacity, 0),
              city: city.reduce(
                (sum, a) => sum + (Number(a.stellplaetze) || 0),
                0,
              ),
            },
          ]
        : [],
    },
  };
};
