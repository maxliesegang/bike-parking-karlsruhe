import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useMemo,
  type ReactNode,
  type CSSProperties,
} from "react";

import { downloadCsv } from "@/lib/csv";
type ColumnType = "text" | "number" | "date" | "boolean" | "link" | "bar";

// A column keyed to a field of the row type `T`, so column keys are checked
// against the data shape and the call sites need no casts.
export interface Column<T> {
  key: keyof T & string;
  render?: (row: T) => ReactNode;
  label: string;
  type: ColumnType;
  barMax?: number;
  /** Value to sort by, where the cell shows something else (e.g. an ISO date
   *  rendered as „12.02.2026“ or „nie“). Falls back to the cell value. */
  sortValue?: (row: T) => number | string | null;
}

interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  id: string;
  ariaLabel: string;
  csvName?: string;
  csvExtra?: (row: T) => Record<string, string | number>;
}

/** Rows above this get a filter field and a scroll box with a pinned header. */
const LONG_TABLE_ROWS = 14;

/** Which edges of a scroll box still have rows beyond them. */
type Overflow = "none" | "top" | "bottom" | "top-bottom";

/**
 * Reports the scrolled-past edges of the table's scroll box, so the frame can
 * fade whichever one is hiding rows.
 *
 * Without it the box cut the last visible row in half against the frame border
 * and gave no sign that scrolling was possible at all — a reader who took the
 * table at face value simply missed the rest of the Umland.
 */
function useOverflowEdges(active: boolean, deps: unknown[]) {
  const ref = useRef<HTMLElement | null>(null);
  const [edges, setEdges] = useState<Overflow>("none");

  const measure = useCallback(() => {
    const node = ref.current;
    if (!node || !active) return setEdges("none");
    // A sub-pixel scroll height is not a hidden row; 1px absorbs rounding.
    const top = node.scrollTop > 1;
    const bottom = node.scrollTop + node.clientHeight < node.scrollHeight - 1;
    setEdges(
      top && bottom ? "top-bottom" : top ? "top" : bottom ? "bottom" : "none",
    );
  }, [active]);

  // Layout effect: the fade should be there on first paint, not one frame late.
  useLayoutEffect(measure, [measure, ...deps]);

  useEffect(() => {
    const node = ref.current;
    if (!node || !active) return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [active, measure]);

  return { ref, edges, measure };
}

const DATE_DE = /^(\d{2})\.(\d{2})\.(\d{4})$/;
// A German figure, optionally signed and with a unit: "1.234", "12 %", "820 m".
const NUMBER_DE = /^[+-]?\d{1,3}(\.\d{3})*(,\d+)?(\s*(%|m|km|×|x))?$/;
/** Cells that carry no value — sorted last in both directions. */
const EMPTY_CELLS = new Set(["—", "-", "", "nie", "k. A."]);

function renderCellContent(
  value: unknown,
  type: ColumnType,
  max?: number,
): ReactNode {
  if (type === "bar") {
    if (typeof value !== "number") return value as ReactNode;
    const fill = max && max > 0 ? Math.round((value / max) * 100) : 0;
    return (
      <span
        className="app-bar"
        style={{ "--app-bar-fill": `${fill}%` } as CSSProperties}
      >
        {value.toLocaleString("de-DE")}
      </span>
    );
  }
  if (type === "link" && value) {
    return (
      // biome-ignore lint/a11y/noAmbiguousAnchorText: the column header names the link target
      <a
        className="kern-link kern-link--x-small"
        href={value as string}
        target="_blank"
        rel="noopener noreferrer"
      >
        Link
      </a>
    );
  }
  if (type === "date") {
    return new Date(value as string).toLocaleDateString("de-DE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  }
  if (type === "boolean") {
    return value ? "Ja" : "Nein";
  }
  // Thousands separators, so a five-digit population reads as one — the bar
  // columns already formatted, and these sat next to them unformatted.
  if (type === "number" && typeof value === "number") {
    return value.toLocaleString("de-DE");
  }
  return value as ReactNode;
}

/**
 * The value a cell actually sorts by.
 *
 * Most numeric columns arrive pre-formatted as German text — „12 %“, „820 m“,
 * „1.234“ — because that is what the reader should see. Comparing those as
 * strings puts 100 before 20, which quietly makes every ranking wrong, so
 * anything that parses as a figure or a date is compared as one. Cells with no
 * value sort last either way: „—“ is not the smallest region, it is an unknown
 * one.
 */
function sortableValue(value: unknown): number | string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (typeof value !== "string") return null;

  const text = value.trim();
  if (EMPTY_CELLS.has(text)) return null;

  const date = DATE_DE.exec(text);
  if (date) return Date.UTC(+date[3], +date[2] - 1, +date[1]);

  if (NUMBER_DE.test(text)) {
    const digits = text
      .replace(/[^\d,.+-]/g, "")
      .replace(/\./g, "")
      .replace(",", ".");
    const parsed = Number(digits);
    if (Number.isFinite(parsed)) return parsed;
  }

  return text.toLocaleLowerCase("de-DE");
}

/** Cell text a filter query is matched against. */
function cellText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") return "";
  return String(value);
}

export default function DataTable<T extends object>({
  data,
  columns,
  id,
  ariaLabel,
  csvName,
  csvExtra,
}: DataTableProps<T>) {
  const [orderBy, setOrderBy] = useState("");
  const [order, setOrder] = useState<"asc" | "desc">("asc");
  const [query, setQuery] = useState("");
  const filterId = useId();
  const search = useRef<HTMLInputElement>(null);
  const [limit, setLimit] = useState(60);

  const isNumeric = (type: ColumnType) => type === "number" || type === "bar";

  // Sorting cycles through three states, ending back at the order the page
  // chose — which is itself information (worst-first, largest-first), and
  // otherwise unrecoverable without a reload.
  const handleSort = (column: Column<T>) => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    setLimit(60);
    if (orderBy !== column.key) {
      setOrderBy(column.key);
      // Figures are read largest-first; names are read A–Z.
      setOrder(isNumeric(column.type) ? "desc" : "asc");
      return;
    }
    if (order === (isNumeric(column.type) ? "desc" : "asc")) {
      setOrder(order === "asc" ? "desc" : "asc");
      return;
    }
    setOrderBy("");
  };

  const filteredData = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("de-DE");
    if (!needle) return data;
    return data.filter((row) =>
      columns.some((col) =>
        cellText(row[col.key]).toLocaleLowerCase("de-DE").includes(needle),
      ),
    );
  }, [columns, data, query]);

  const sortedData = useMemo(() => {
    const column = columns.find((col) => col.key === orderBy);
    if (!column) return filteredData;

    const direction = order === "asc" ? 1 : -1;
    const sortValueOf = (row: T) =>
      column.sortValue
        ? sortableValue(column.sortValue(row))
        : sortableValue(row[column.key]);

    return [...filteredData]
      .map((row, index) => ({ row, index, value: sortValueOf(row) }))
      .sort((a, b) => {
        if (a.value === null || b.value === null) {
          if (a.value === b.value) return a.index - b.index;
          return a.value === null ? 1 : -1;
        }
        if (typeof a.value === "string" || typeof b.value === "string") {
          return (
            String(a.value).localeCompare(String(b.value), "de") * direction
          );
        }
        return (a.value - b.value) * direction || a.index - b.index;
      })
      .map((entry) => entry.row);
  }, [columns, filteredData, order, orderBy]);

  const sortedColumn = columns.find((col) => col.key === orderBy);

  // Per-column maxima drive the bar fills. Taken over the unfiltered data, so a
  // filtered row keeps the bar length it had in the full table.
  const barMax = useMemo(() => {
    const maxima: Record<string, number> = {};
    for (const col of columns) {
      if (col.type !== "bar") continue;
      maxima[col.key] =
        col.barMax ??
        data.reduce((max, row) => {
          const v = (row as Record<string, unknown>)[col.key];
          return typeof v === "number" && v > max ? v : max;
        }, 0);
    }
    return maxima;
  }, [columns, data]);

  const isLong = data.length > LONG_TABLE_ROWS;
  const showSearch = isLong || query.length > 0;
  const {
    ref: scrollRef,
    edges,
    measure,
  } = useOverflowEdges(isLong, [sortedData, limit]);

  return (
    <div className="app-table-frame" data-overflow={edges}>
      <div className="app-table-toolbar">
        {showSearch ? (
          <div className="kern-form-input app-table-filter">
            <label className="kern-sr-only kern-label" htmlFor={filterId}>
              {ariaLabel} filtern
            </label>
            <input
              ref={search}
              id={filterId}
              aria-controls={id}
              className="kern-form-input__input"
              type="search"
              value={query}
              placeholder={
                id === "supply" || id === "rides"
                  ? "Ort suchen"
                  : "Tabelle durchsuchen"
              }
              onChange={(event) => {
                if (scrollRef.current) scrollRef.current.scrollTop = 0;
                setLimit(60);
                setQuery(event.target.value);
              }}
            />
          </div>
        ) : (
          <span className="app-table-meta">
            {data.length === 1
              ? "1 Eintrag"
              : `${data.length.toLocaleString("de-DE")} Einträge`}
          </span>
        )}
        <span className="app-table-meta" aria-live="polite">
          {showSearch &&
            `${sortedData.length.toLocaleString("de-DE")} von ${data.length.toLocaleString("de-DE")} Einträgen · `}
          {sortedColumn
            ? `sortiert nach ${sortedColumn.label}, ${order === "asc" ? "aufsteigend" : "absteigend"}`
            : "Nach Spalte sortieren ↕"}
        </span>
        {csvName && (
          <button
            type="button"
            className="app-chip"
            disabled={!sortedData.length}
            onClick={() =>
              downloadCsv(csvName, [
                [
                  ...columns.map((c) => c.label),
                  ...Object.keys(csvExtra?.(sortedData[0]) ?? {}),
                ],
                ...sortedData.map((row) => [
                  ...columns.map((c) => row[c.key]),
                  ...Object.values(csvExtra?.(row) ?? {}),
                ]),
              ])
            }
            aria-label={`${ariaLabel} als CSV herunterladen`}
          >
            {query.trim() ? "Treffer als CSV" : "CSV herunterladen"}
          </button>
        )}
      </div>
      <section
        ref={scrollRef}
        className={`kern-table-responsive app-table-scroll ${isLong ? "app-table-scroll--tall" : ""}`}
        aria-label={ariaLabel}
        onScroll={isLong ? measure : undefined}
      >
        <table
          id={id}
          className="kern-table kern-table--striped kern-table--small"
          aria-label={ariaLabel}
        >
          <thead>
            <tr className="kern-table__row">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`kern-table__header ${isNumeric(col.type) ? "kern-table__header--numeric" : ""}`}
                  data-key={col.key}
                  data-type={col.type}
                  scope="col"
                  aria-sort={
                    orderBy === col.key
                      ? order === "asc"
                        ? "ascending"
                        : "descending"
                      : "none"
                  }
                >
                  <button
                    type="button"
                    className="app-sort-button"
                    onClick={() => handleSort(col)}
                  >
                    <span>{col.label}</span>
                    <span className="app-sort-icon" aria-hidden="true">
                      {orderBy === col.key
                        ? order === "asc"
                          ? "↑"
                          : "↓"
                        : "↕"}
                    </span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="kern-table__body">
            {sortedData.slice(0, limit).map((item, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: generic rows carry no stable id
              <tr className="kern-table__row" key={index}>
                {columns.map((col) => (
                  <td
                    className={`kern-table__cell ${isNumeric(col.type) ? "kern-table__cell--numeric" : ""}`}
                    key={col.key}
                  >
                    {col.render
                      ? col.render(item)
                      : renderCellContent(
                          item[col.key],
                          col.type,
                          barMax[col.key],
                        )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {sortedData.length > limit && (
          <button
            type="button"
            className="app-chip app-more"
            onClick={() => setLimit(limit + 60)}
          >
            Weitere Einträge anzeigen ({limit} von {sortedData.length})
          </button>
        )}
      </section>
      {sortedData.length === 0 && query.trim() && (
        <p className="app-table-empty">
          Kein Eintrag passt zu „{query}“.{" "}
          <button
            type="button"
            className="app-sort-button"
            onClick={() => {
              setQuery("");
              search.current?.focus();
            }}
          >
            Suche löschen
          </button>
        </p>
      )}
    </div>
  );
}
