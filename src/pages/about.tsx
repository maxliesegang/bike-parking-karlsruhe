import Head from "next/head";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";

export default function About() {
  return (
    <>
      <Head>
        <title>Über die Daten — Fahrradparken Karlsruhe</title>
        <meta
          name="description"
          content="Informationen über die Datenquellen der Fahrrad-Abstellanlagen"
        />
        <link rel="icon" href="/favicon.ico" />
      </Head>

      <div className="app-page">
        <PageHeader eyebrow="Quellen und Methodik" title="Über die Daten">
          Woher die Zahlen kommen und wie sie gerechnet werden.
        </PageHeader>

        <div className="app-copy">
          <section className="app-prose" aria-labelledby="osm-heading">
            <h2 id="osm-heading" className="kern-heading-x-large">
              OpenStreetMap
            </h2>
            <p>
              Die Hauptdatenquelle dieser Anwendung sind die{" "}
              <Link className="kern-link" href="https://www.openstreetmap.org">
                OpenStreetMap
              </Link>{" "}
              Fahrrad-Abstellanlagen (amenity=bicycle_parking), monatlich über
              die Overpass API geholt. Abgedeckt sind Karlsruhe und die
              Gemeinden im Umland.
            </p>
            <p>
              <strong>Privates Parken</strong> (Zugang <em>private</em>,{" "}
              <em>no</em> oder <em>restricted</em>) bleibt außen vor.
              Kundenparkplätze, etwa an Supermärkten, sind enthalten.
            </p>
            <p>
              © OpenStreetMap-Mitwirkende. Veröffentlicht unter der{" "}
              <Link
                className="kern-link"
                href="https://opendatacommons.org/licenses/odbl/"
              >
                Open Data Commons Open Database License (ODbL)
              </Link>
              .
            </p>
          </section>

          <section className="app-prose" aria-labelledby="city-heading">
            <h2 id="city-heading" className="kern-heading-x-large">
              Stadt Karlsruhe (Offene Daten)
            </h2>
            <p>
              Als Gegenprobe dient der Datensatz{" "}
              <Link
                className="kern-link"
                href="https://transparenz.karlsruhe.de/dataset/fahrrad-abstellanlagen"
              >
                Fahrrad Abstellanlagen
              </Link>{" "}
              der{" "}
              <Link
                className="kern-link"
                href="https://transparenz.karlsruhe.de/organization/47f81b28-f494-4bca-a36c-b636924ad0c3"
              >
                Stadt Karlsruhe
              </Link>
              . Veröffentlicht unter der Lizenz{" "}
              <Link
                className="kern-link"
                href="http://creativecommons.org/licenses/by/4.0/"
              >
                Creative Commons Namensnennung - 4.0 International (CC-BY 4.0)
              </Link>
              .
            </p>
          </section>

          <section className="app-prose" aria-labelledby="method-heading">
            <h2 id="method-heading" className="kern-heading-x-large">
              Methodik
            </h2>
            <p>
              Jede Anlage gehört zu genau einer Region: in Karlsruhe zu einem
              Stadtteil (admin_level 10) oder Stadtbezirk (admin_level 9), im
              Umland zu einer Gemeinde (admin_level 8). Diese Ebenen
              überschneiden sich nicht.
            </p>
            <p>
              Die Regionen bilden zwei Gruppen:{" "}
              <strong>Karlsruher Stadtteile</strong> und{" "}
              <strong>Umland-Gemeinden</strong>. Bewertet und sortiert wird nur
              innerhalb einer Gruppe. Ein direkter Vergleich zwischen beiden
              sagt wenig aus.
            </p>
            <p>
              Einwohnerzahlen und Flächen der Karlsruher Stadtteile stammen aus
              amtlichen Angaben der Stadt, die der Umland-Gemeinden über{" "}
              <Link className="kern-link" href="https://www.wikidata.org">
                Wikidata
              </Link>{" "}
              aus der amtlichen Statistik; deren Fläche wird aus der Geometrie
              berechnet. Verkehrsknoten wie der Hauptbahnhof heben die
              Pro-Kopf-Versorgung einer Region stark an und werden auf der
              Analyse-Seite deshalb getrennt ausgewiesen.
            </p>
          </section>

          <section className="app-prose" aria-labelledby="map-link-heading">
            <h2 id="map-link-heading" className="kern-heading-x-large">
              Weitere Karte
            </h2>
            <p>
              Eine offizielle interaktive Karte gibt es im Mobilitätsportal der
              TechnologieRegion Karlsruhe.
            </p>
            <p>
              <a
                className="kern-btn kern-btn--primary"
                href="https://mobil.trk.de/portal.html?city=LKKarlsruhe&lang=de&theme=fahrradabstellanlagen&lat=49.05152749000004&lng=8.58987063&zoom=11"
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className="kern-label">Zum Mobilitätsportal</span>
              </a>
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
