import type { GetStaticProps } from "next";
import Head from "next/head";
import { getOsmData } from "@/lib/osmDataCache";
import { writeTargets } from "@/lib/mapDataWriter";
import { loadDestinations } from "@/lib/osm/loadDestinations";
import { peerGroupOf } from "@/lib/osm/peerGroups";
import { Reach, type ReachProps } from "@/components/Reach";

export default function Standorte(props: ReachProps) {
  return (
    <>
      <Head>
        <title>Standortsuche – Fahrradparken Karlsruhe</title>
      </Head>
      <div className="app-page">
        <Reach {...props} />
      </div>
    </>
  );
}
export const getStaticProps: GetStaticProps<ReachProps> = async () => {
  const { districts, regions } = getOsmData();
  const { targets, date } = loadDestinations(districts);
  writeTargets(targets);
  return {
    props: {
      date,
      places: regions
        .map((r) => ({ name: r.name, group: peerGroupOf(r) }))
        .sort((a, b) => a.name.localeCompare(b.name, "de")),
    },
  };
};
