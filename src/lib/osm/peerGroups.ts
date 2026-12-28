// Compare districts and surrounding municipalities separately.
import type { RegionInfo } from "@/models/region";

export type PeerGroup = "stadt" | "umland";

export const PEER_GROUPS: PeerGroup[] = ["stadt", "umland"];

export const PEER_GROUP_LABEL: Record<PeerGroup, string> = {
  stadt: "Karlsruher Stadtteile",
  umland: "Gemeinden im Umland",
};

/** AL9/AL10 tile Karlsruhe city; AL8 are the surrounding municipalities. */
export function peerGroupOf(info: RegionInfo): PeerGroup {
  return info.adminLevel === 8 ? "umland" : "stadt";
}
