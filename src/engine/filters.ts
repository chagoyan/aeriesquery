import type { Diagnostic, RunOptions, ResultSet, Student } from './types';
import { evaluate, studentKey } from './evaluator';
import { parseQuery } from './parser';

/** One KEEP or SKIP in the practice mode. It stores the students it matched, so undo and replay never depend on later data. */
export interface FilterEntry {
  id: number;
  kind: 'KEEP' | 'SKIP';
  origin: 'query' | 'results';
  /** The statement, or a description for "Kept from results". */
  label: string;
  keys: string[];
}

/** The students still in view after the filters, oldest first. null means no filters, so everyone. */
export function visibleSet(all: Student[], filters: FilterEntry[]): Set<string> | null {
  if (filters.length === 0) return null;
  let vis = new Set(all.map(studentKey));
  for (const f of filters) {
    const m = new Set(f.keys);
    vis = new Set([...vis].filter((k) => (f.kind === 'KEEP' ? m.has(k) : !m.has(k))));
  }
  return vis;
}

export interface FilterRun {
  ok: boolean;
  diagnostics: Diagnostic[];
  kind?: 'KEEP' | 'SKIP';
  /** The matching students, shown in the results window (KEEP: retained, SKIP: excluded). */
  result?: ResultSet;
  /** Set only when the statement matched at least one student and so becomes a filter. */
  entry?: Omit<FilterEntry, 'id'>;
}

/**
 * Runs KEEP STU IF ... or SKIP STU IF ... against the students still in view. Run previews the matching
 * students and, when any match, adds the filter. A statement that matches nobody is not added, so the
 * practice mode can never leave an empty student list (Simulator-assumed).
 */
export function runKeepSkip(text: string, opts: RunOptions): FilterRun {
  const parsed = parseQuery(text);
  const hasError = parsed.diagnostics.some((d) => d.severity === 'error');
  const q = parsed.query;
  if (!q || hasError || (q.command !== 'KEEP' && q.command !== 'SKIP')) return { ok: false, diagnostics: parsed.diagnostics };
  const result = evaluate({ command: 'LIST', table: 'STU', tables: [], fields: [], by: [], cond: q.cond }, opts);
  const diagnostics = [...parsed.diagnostics];
  if (result.rows.length === 0) {
    diagnostics.push({
      kind: 'empty',
      severity: 'info',
      wording: 'Aeries wording',
      message: 'Your query does not return any data!',
      detail: `No student matched, so this ${q.command} was not added.`,
    });
    return { ok: true, diagnostics, kind: q.command };
  }
  return {
    ok: true,
    diagnostics,
    kind: q.command,
    result,
    entry: { kind: q.command, origin: 'query', label: text.trim().replace(/\s+/g, ' '), keys: result.rows.map((r) => r.key as string) },
  };
}
