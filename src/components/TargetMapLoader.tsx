import dynamic from "next/dynamic";
export const TargetMap = dynamic(() => import("./TargetMap"), {
  ssr: false,
  loading: () => <div className="app-loading">Karte wird geladen …</div>,
});
