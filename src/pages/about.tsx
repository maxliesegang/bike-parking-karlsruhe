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
      </Head>

      <div className="app-page">
        <PageHeader eyebrow="Quellen und Methodik" title="Über die Daten">
          Die Karte und die Analysen basieren auf OpenStreetMap. Der städtische
          Datensatz dient dem Quellenvergleich.
        </PageHeader>

        <div className="app-options">
          <a className="kern-link" href="#method-heading">
            Berechnung der Kennzahlen
          </a>
          <Link className="kern-link" href="/progress">
            Zeitreihe der Kartierung
          </Link>
          <Link className="kern-link" href="/vergleich">
            Quellenvergleich
          </Link>
        </div>
        <div className="app-copy">
          <section className="app-prose" aria-labelledby="osm-heading">
            <h2 id="osm-heading" className="kern-heading-x-large">
              OpenStreetMap
            </h2>
            <p>
              Die Anwendung ruft monatlich Fahrradabstellanlagen und
              Alltagsziele in Karlsruhe und im Umland aus{" "}
              <Link className="kern-link" href="https://www.openstreetmap.org">
                OpenStreetMap
              </Link>{" "}
              ab.
            </p>
            <p>
              <strong>Zugang.</strong> Private und gesperrte Anlagen bleiben
              außen vor. Anlagen für Kundschaft oder mit unklarem Zugang zählen
              mit. Die{" "}
              <Link className="kern-link" href="/standorte">
                Standortsuche
              </Link>{" "}
              zeigt getrennt, bei welchen Zielen mindestens eine Anlage für alle
              zugänglich ist. Dazu zählen auch Anlagen auf Privatgrund, wenn die
              öffentliche Nutzung geduldet wird.
            </p>
            <p>
              © OpenStreetMap-Mitwirkende. Veröffentlicht unter der{" "}
              <Link
                className="kern-link"
                href="https://opendatacommons.org/licenses/odbl/"
              >
                Open Database License (ODbL)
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
                href="https://creativecommons.org/licenses/by/4.0/"
              >
                Creative Commons Namensnennung - 4.0 International (CC-BY 4.0)
              </Link>
              .
            </p>
          </section>

          <section className="app-prose" aria-labelledby="method-heading">
            <h2 id="method-heading" className="kern-heading-x-large">
              Berechnung der Kennzahlen
            </h2>
            <p>
              Bei überlappenden Grenzen zählt die kleinste Verwaltungseinheit.
              Jede Anlage gehört damit zu einem Karlsruher Stadtteil oder Bezirk
              oder zu einer Gemeinde im Umland.
            </p>
            <p>
              Die Einwohnerzahlen der Stadtteile stammen aus Angaben der Stadt
              Karlsruhe. Für das Umland nutzen wir die Einwohnerzahlen der
              Gebietsgrenzen in OpenStreetMap, ergänzt aus{" "}
              <Link className="kern-link" href="https://www.wikidata.org">
                Wikidata
              </Link>
              . Die Bezugsjahre können abweichen.
            </p>
            <p>
              <strong>Plätze je 1.000 Einwohner.</strong> Für den CSV-Export
              teilen wir die Zahl der erfassten Plätze durch die Einwohnerzahl
              und multiplizieren mit 1.000. Ohne Einwohnerzahl oder bekannte
              Platzzahl bleibt das Feld leer.
            </p>
            <p>
              <strong>Abdeckung.</strong> Wir vergleichen namentlich erfasste
              Schulen, Kitas, Geschäfte, Gastronomie, Apotheken, Bahn- und
              Tramhalte, Sportstätten, Kliniken sowie Kultur- und öffentliche
              Einrichtungen mit allen erfassten Anlagen. Gleichnamige Ziele
              derselben Kategorie innerhalb von 100 Metern zählen einmal. Die
              Suche nach Anlagen reicht über Stadtteilgrenzen hinweg und endet
              am Rand des Untersuchungsgebiets.
            </p>
            <p>
              <strong>Ortsvergleich.</strong> Der Anteil gibt an, für wie viele
              Ziele mindestens eine Anlage im gewählten Umkreis erfasst ist.
              Jedes Ziel zählt einmal. Bei wenigen Zielen kann eine einzelne
              Anlage den Anteil stark verändern.
            </p>
            <p>
              <strong>Median.</strong> Wir sortieren die Anteile für dieselbe
              Zielauswahl und denselben Umkreis innerhalb der Stadt oder des
              Umlands. Der mittlere Wert ist der Median. Bei gerader Anzahl
              zählt der Mittelwert der beiden mittleren Werte. Orte ohne
              erfasste Ziele bleiben außen vor.
            </p>
            <p>
              <strong>Entfernung.</strong> Die Messung verwendet die Luftlinie
              zum Zielpunkt oder zum Mittelpunkt des umschließenden Rechtecks
              einer Fläche. Gleise, Straßenquerungen und tatsächliche Eingänge
              können den Weg verändern. Eine Lücke kann auch durch fehlende
              Kartierung entstehen.
            </p>
            <p>
              <strong>Wetterschutz.</strong> Wir zählen alle erfassten Plätze
              einer Anlage. Eine teilweise Überdachung fällt ebenso wie eine
              fehlende Angabe unter „Dach unklar“. Bei Bike+Ride zählt die
              Kennzeichnung in OpenStreetMap. Nähe zum Bahnhof allein reicht
              dafür nicht aus.
            </p>
            <p>
              Die Daten enthalten keine Belegungszahlen. Vor einer Entscheidung
              über zusätzliche Stellplätze lohnt sich eine Zählung zu
              verschiedenen Tageszeiten, auch abseits der vorhandenen Ständer.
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
