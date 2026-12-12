const DEFAULT_SHEET_ID = '1sVjpnuu1bIwOXE_JXfaTwgVj_xZ5wNH-otXOtGb1CnE';

export function getDefaultSheetId(): string {
  return DEFAULT_SHEET_ID;
}

function extractSheetId(value: string): string {
  const v = String(value || '').trim();
  const m = v.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (m) return m[1];
  if (/^[a-zA-Z0-9-_]{20,}$/.test(v)) return v;
  return '';
}

function parseGviz(text: string): Record<string, any>[] {
  const m = text.match(/setResponse\((.*)\);?\s*$/s);
  if (!m) throw new Error('Could not read sheet. Ensure it is shared as "Anyone with the link can view".');
  const json = JSON.parse(m[1]);
  const cols = (json.table?.cols || []).map((c: any) => String(c.label || c.id || '').trim());
  return (json.table?.rows || []).map((r: any) => {
      const obj: Record<string, any> = {};
      (r.c || []).forEach((cell: any, i: number) => {
        const key = cols[i] || `col_${i}`;
        obj[key] = cell ? (cell.f ?? cell.v ?? '') : '';
      });
      return obj;
    }).filter((row: Record<string, any>) => Object.values(row).some((v) => String(v).trim() !== ''));
}

async function fetchWithBackoff(url: string, retries = 3): Promise<string> {
  let attempt = 0;
  while (attempt < retries) {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      attempt += 1;
      if (attempt >= retries) throw err;
      await new Promise((r) => setTimeout(r, 350 * attempt * attempt));
    }
  }
  throw new Error('Failed to fetch sheet data after retries.');
}

export async function fetchSheetRows(sheetId: string, tabName: string): Promise<Record<string, any>[]> {
  const id = extractSheetId(sheetId) || DEFAULT_SHEET_ID;
  const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(id)}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(tabName)}`;
  const text = await fetchWithBackoff(url, 3);
  return parseGviz(text);
}
