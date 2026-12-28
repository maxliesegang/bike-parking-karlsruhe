import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect } from "react";
import { PageHeader } from "@/components/PageHeader";

const topics = [
  {
    title: "Entfernungskarte",
    href: "/karte?ansicht=erreichbarkeit",
    text: "Wie weit ist die nächste Anlage von einem Punkt auf der Karte entfernt?",
    icon: "M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2z M9 3v16 M15 5v16",
  },
  {
    title: "Lücken finden",
    href: "/standorte",
    text: "Bei welchen Schulen, Geschäften oder Haltestellen ist kein Fahrradständer erfasst?",
    icon: "M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0 M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  },
  {
    title: "Eine Anlage für mehrere Ziele",
    href: "/standorte?modus=einzige",
    text: "Welche Ziele haben denselben Fahrradständer als einzige Option?",
    icon: "M10 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0 M12 10V6 M10 13l-5 4 M14 13l5 4 M10 4a2 2 0 1 0 4 0 2 2 0 1 0-4 0 M2 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0 M18 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  },
  {
    title: "Ortsvergleich",
    href: "/analyse",
    text: "Wie gut sind die Ziele in meinem Stadtteil oder meiner Gemeinde versorgt?",
    icon: "M3 3v18h18 M7 16v-6 M12 16V4 M17 16V8",
  },
  {
    title: "Bike+Ride",
    href: "/karte?ansicht=ride",
    text: "Wo kann ich mein Rad abstellen und in Bus oder Bahn umsteigen?",
    icon: "M5 6q0-3 3-3h8q3 0 3 3v10q0 2-2 2H7q-2 0-2-2z M5 11h14 M12 3v8 M8 15h.5 M16 15h-.5 M8 18l-3 3 M16 18l3 3",
  },
  {
    title: "Anlagen vor Ort",
    href: "/karte?ansicht=anlagen",
    text: "Wie viele Plätze gibt es und wer darf sie nutzen?",
    icon: "M3 3h18v18H3z M9 17V7h4a3 3 0 0 1 0 6H9",
  },
];

export default function Home() {
  const router = useRouter();
  // Preserve previously shared links to the old landing page's filters.
  useEffect(() => {
    if (
      router.isReady &&
      ["ort", "art", "radius", "ziel", "luecken"].some((k) => k in router.query)
    )
      void router.replace({ pathname: "/standorte", query: router.query });
  }, [router]);
  return (
    <>
      <Head>
        <title>Fahrradparken Karlsruhe</title>
        <meta
          name="description"
          content="Fahrradstellplätze in Karlsruhe und im Umland. Karten, Standortsuche und Vergleich der Stadtteile."
        />
      </Head>
      <div className="app-page">
        <PageHeader
          eyebrow="Karten und Analysen"
          title="Fahrradparken in Karlsruhe"
        />
        <nav aria-label="Karten und Analysen" className="app-topics">
          {topics.map((item) => (
            <Link
              className="kern-card app-topic"
              key={item.title}
              href={item.href}
            >
              <svg
                width="32"
                height="32"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d={item.icon} />
              </svg>
              <span>
                <strong>{item.title}</strong>
                <span>{item.text}</span>
              </span>
              <span aria-hidden="true">→</span>
            </Link>
          ))}
        </nav>
      </div>
    </>
  );
}
