/** Minimal RFC 4180 parser: quoted fields, doubled quotes, CRLF, BOM. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const input = text.replace(/^\uFEFF/, "");

  const endRow = () => {
    row.push(field);
    if (row.some((cell) => cell.trim() !== "")) rows.push(row);
    row = [];
    field = "";
  };

  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quoted) {
      if (char !== '"') field += char;
      else if (input[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = false;
    } else if (char === '"' && field === "") quoted = true;
    else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") endRow();
    else if (char !== "\r") field += char;
  }

  if (quoted) throw new Error("CSV has an unclosed quoted field");
  endRow();
  return rows;
}

/** Maps data rows to objects keyed by the header row. */
export function parseCsvRecords(
  text: string,
  requiredColumns: readonly string[],
): Record<string, string>[] {
  const [header, ...rows] = parseCsv(text);
  const columns = (header ?? []).map((name) => name.trim());
  const missing = requiredColumns.filter((name) => !columns.includes(name));
  if (missing.length > 0) {
    throw new Error(`CSV is missing columns: ${missing.join(", ")}`);
  }
  return rows.map((cells, rowIndex) => {
    if (cells.length !== columns.length) {
      throw new Error(
        `CSV record ${rowIndex + 1} has ${cells.length} fields, expected ${columns.length}`,
      );
    }
    return Object.fromEntries(columns.map((name, i) => [name, cells[i].trim()]));
  });
}

/** A spreadsheet runs a cell starting with these as a formula. */
const FORMULA = /^[=+\-@\t\r]/;

export function toCsv(rows: (string | number | null | undefined)[][]): string {
  const cell = (value: string | number | null | undefined) => {
    let text = value == null ? "" : String(value);
    if (typeof value === "string" && FORMULA.test(text)) text = `'${text}`;
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  // The BOM makes Excel read Hindi correctly.
  return "\uFEFF" + rows.map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n";
}
