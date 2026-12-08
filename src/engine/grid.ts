import type { ResultRow, ResultSet } from './types';

/** Aeries shows 400 records per results page by default (Beginning Query; Aeries lets you change the page size, the lab does not). */
export const PAGE_SIZE = 400;

export type SortDir = 'asc' | 'desc';

export interface SortState {
  col: number | null;
  dir: SortDir | null;
}

/** Header click cycle: ascending, then descending, then no sort on that column. */
export function nextSortState(state: SortState, clicked: number): SortState {
  if (state.col !== clicked) return { col: clicked, dir: 'asc' };
  if (state.dir === 'asc') return { col: clicked, dir: 'desc' };
  return { col: null, dir: null };
}

/** Column filters keep rows whose displayed text contains the typed value (Simulator-assumed). */
export function filterRows(rows: ResultRow[], filters: Record<number, string>): ResultRow[] {
  const active = Object.entries(filters).filter(([, v]) => v.trim() !== '');
  if (active.length === 0) return rows;
  return rows.filter((r) => active.every(([col, v]) => r.cells[Number(col)].toLowerCase().includes(v.trim().toLowerCase())));
}

export function sortRows(rows: ResultRow[], state: SortState): ResultRow[] {
  if (state.col === null || state.dir === null) return rows;
  const col = state.col;
  const sign = state.dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = a.sortKeys[col];
    const y = b.sortKeys[col];
    if (typeof x === 'number' && typeof y === 'number') return sign * (x - y);
    const sx = String(x);
    const sy = String(y);
    return sign * (sx < sy ? -1 : sx > sy ? 1 : 0);
  });
}

export function paginate<T>(rows: T[], page: number, size: number = PAGE_SIZE): { rows: T[]; pages: number; page: number } {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const p = Math.min(Math.max(1, page), pages);
  return { rows: rows.slice((p - 1) * size, p * size), pages, page: p };
}

/** What the learner sees in the grid: filter, then sort, then page. Never used by the answer checker. */
export function gridView(result: ResultSet, sort: SortState, filters: Record<number, string>, page: number) {
  const filtered = filterRows(result.rows, filters);
  const sorted = sortRows(filtered, sort);
  const pg = paginate(sorted, page);
  return { total: result.rows.length, matching: filtered.length, ...pg };
}
