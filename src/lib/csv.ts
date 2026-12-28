// German spreadsheet defaults. Treat untrusted OSM names as text, even when
// the first character would normally introduce a spreadsheet formula.
function field(value: unknown) {
  if (typeof value === "number") return String(value).replace(".", ",");
  const text = value === "—" ? "" : String(value ?? "");
  const safe = /^\s*[=+@-]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function downloadCsv(name: string, rows: unknown[][]) {
  const csv = rows.map((row) => row.map(field).join(";")).join("\r\n");
  const url = URL.createObjectURL(
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
