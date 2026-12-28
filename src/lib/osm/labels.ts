// OSM `bicycle_parking` tag values mapped to the German labels shown in the UI,
// plus the access-tag value sets used to classify how usable a spot is.

const PARKING_TYPE_LABELS: Record<string, string> = {
  safe_loops: "Sicherheitsbügel",
  wide_stands: "Breite Bügel",
  "two-tier": "Doppelstock",
  floor: "Bodenhalterung",
  stands: "Fahrradständer",
  rack: "Fahrradständer",
  wall_loops: "Wandbügel",
  bollard: "Bügel",
  shed: "Fahrradschuppen",
  locker: "Fahrradbox",
  lockers: "Fahrradbox",
  building: "Gebäude",
  ground_slots: "Bodenhalterung",
  two_tier: "Doppelstock",
  parking_meter: "Parkscheinautomat",
  anchors: "Anker",
  handlebar_holder: "Lenkerhalter",
  safe_loop: "Sicherheitsbügel",
  street_side: "Seitenstreifen",
  informal: "Informell",
  lean_to: "Anlehnbügel",
};

/** German label for a `bicycle_parking` value (or the raw value / "Unbekannt"). */
export function parkingTypeLabel(value: string | undefined): string {
  if (!value) return "Unbekannt";
  return PARKING_TYPE_LABELS[value] || value;
}

// Access values that mark parking as not publicly usable — dropped entirely.
export const PRIVATE_ACCESS = new Set(["private", "no", "restricted"]);

export const ACCESS_LABEL = {
  public: "Öffentlich zugänglich",
  unknown: "Zugang unklar",
  restricted: "Nur eingeschränkt zugänglich",
};

export type Access = keyof typeof ACCESS_LABEL;

const accessDetails = new Map<string, [Access, string]>([
  ["yes", ["public", "öffentlich zugänglich"]],
  ["public", ["public", "öffentlich zugänglich"]],
  ["permissive", ["public", "öffentliche Nutzung geduldet"]],
  ["customers", ["restricted", "nur für Kundschaft"]],
  ["permit", ["restricted", "nur mit Genehmigung"]],
  ["members", ["restricted", "nur für Mitglieder"]],
  ["visitors", ["restricted", "nur für Gäste"]],
  [
    "customers;visitors;members",
    ["restricted", "nur für Kundschaft, Gäste und Mitglieder"],
  ],
]);

export function parkingAccess(value: string): Access {
  return accessDetails.get(value)?.[0] ?? "unknown";
}

export function accessDescription(value: string): string {
  return accessDetails.get(value)?.[1] ?? ACCESS_LABEL.unknown;
}
