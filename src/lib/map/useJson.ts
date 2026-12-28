import { useEffect, useState } from "react";

/**
 * Fetches a JSON endpoint, with abort-on-unmount cleanup and a `failed` flag.
 *
 * `enabled` gates the fetch: false → no request is sent, and a later transition
 * to true triggers it. Once `data` is populated it stays, so a component can
 * toggle `enabled` off without losing already-fetched data.
 */
export function useJson<T>(url: string, enabled: boolean) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!enabled || data !== null) return;
    const controller = new AbortController();
    setFailed(false);
    fetch(url, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json: T) => {
        if (!controller.signal.aborted) setData(json);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [url, enabled, data]);
  return { data, failed };
}
