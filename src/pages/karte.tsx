import Head from "next/head";
import Link from "next/link";
import type { GetStaticProps } from "next";
import { useRouter } from "next/router";
import { getOsmData } from "@/lib/osmDataCache";
import { writeCoverageData, writeMapData } from "@/lib/mapDataWriter";
import { buildCoverageGrid } from "@/lib/osm/coverage";
import { PageHeader } from "@/components/PageHeader";
import ParkingMap from "@/components/ParkingMap";

export default function Karte() {
  const { query } = useRouter();
  return (
    <>
      <Head>
        <title>Karte – Fahrradparken Karlsruhe</title>
      </Head>
      <div className="app-page app-atlas">
        <PageHeader
          eyebrow="Karlsruhe und Umland"
          title="Abstellanlagen auf der Karte"
        />
        <ParkingMap />
        {query.ansicht === "ride" ? (
          <div className="app-options">
            <Link className="kern-link" href="/analyse?umstieg=1">
              Bike+Ride nach Stadtteil
            </Link>
            <Link className="kern-link" href="/analyse?gruppe=umland&umstieg=1">
              Bike+Ride im Umland
            </Link>
          </div>
        ) : (
          <Link href="/standorte" className="kern-link">
            Entfernungen für einzelne Ziele prüfen
          </Link>
        )}
      </div>
    </>
  );
}
export const getStaticProps: GetStaticProps = async () => {
  const { parkings, districts } = getOsmData();
  writeMapData(parkings);
  writeCoverageData(buildCoverageGrid(parkings, districts));
  return { props: {} };
};
