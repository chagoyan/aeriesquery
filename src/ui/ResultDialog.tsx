import { useEffect, useMemo, useRef, useState } from 'react';
import type { ResultSet } from '../engine/types';
import { gridView, nextSortState, PAGE_SIZE } from '../engine/grid';
import type { SortState } from '../engine/grid';

interface Props {
  result: ResultSet;
  queryText: string;
  onClose: () => void;
  exerciseNote: { pass: boolean; message: string } | null;
  /** Shown at the top for a KEEP or SKIP preview. */
  previewNote?: string | null;
  /** The Keep Students bar, offered above the results of a LIST on STU. */
  onKeepStudents?: (() => void) | null;
  filterSummary?: string | null;
}

/**
 * The results window. Header clicks, column filters and paging only change what is shown here;
 * they never change what the query returned, and the answer checker never sees them.
 */
export function ResultDialog({ result, queryText, onClose, exerciseNote, previewNote, onKeepStudents, filterSummary }: Props) {
  const [sort, setSort] = useState<SortState>({ col: null, dir: null });
  const [filters, setFilters] = useState<Record<number, string>>({});
  const [draft, setDraft] = useState<Record<number, string>>({});
  const [openFilter, setOpenFilter] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const view = useMemo(() => gridView(result, sort, filters, page), [result, sort, filters, page]);
  const filtered = Object.values(filters).some((v) => v.trim() !== '');

  const applyFilter = (col: number) => {
    setFilters((f) => ({ ...f, [col]: draft[col] ?? '' }));
    setPage(1);
    setOpenFilter(null);
  };
  const clearFilter = (col: number) => {
    setFilters((f) => ({ ...f, [col]: '' }));
    setDraft((d) => ({ ...d, [col]: '' }));
    setPage(1);
    setOpenFilter(null);
  };

  return (
    <div className="overlay" role="presentation">
      <div className="dialog results" role="dialog" aria-modal="true" aria-labelledby="results-title">
        <header className="dialog-head">
          <div>
            <h2 id="results-title">Query results</h2>
            <p className="mono small" aria-label="The query that was run">{queryText.trim()}</p>
          </div>
          <button ref={closeRef} type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </header>

        {filterSummary ? (
          <p className="join-info" data-testid="dialog-filter-note">
            {filterSummary}
          </p>
        ) : null}
        {previewNote ? (
          <p className="join-info" data-testid="preview-note">
            {previewNote}
          </p>
        ) : null}
        {onKeepStudents ? (
          <div className="keep-bar" data-testid="keep-bar">
            <button type="button" className="btn small-btn" onClick={onKeepStudents}>
              Keep Students
            </button>
            <p className="fine">Keeps every student in this query result as a KEEP filter. Sorting and filtering the grid do not change which students are kept.</p>
          </div>
        ) : null}

        <p className="count" aria-live="polite">
          {filtered ? `${view.matching} of ${view.total} records match the filters` : `${view.total} record${view.total === 1 ? '' : 's'}`}
          {result.includeInactive ? ' · inactive students included' : ''}
          {view.pages > 1 ? ` · page ${view.page} of ${view.pages} (${PAGE_SIZE} records per page)` : ''}
        </p>

        {result.join ? (
          <p className="join-info" data-testid="join-info">
            <strong>
              {result.join.records} {result.join.noun} record{result.join.records === 1 ? '' : 's'}
              {result.join.students > 0 && result.join.records !== result.join.students ? ` for ${result.join.students} student${result.join.students === 1 ? '' : 's'}` : ''}.
            </strong>{' '}
            {result.command === 'LIST' ? `Each row is ${result.join.grain.replace(/^one row per /, 'one ')}.` : (result.join.students > 0 && result.join.noun !== 'student' ? `Counts are of ${result.join.noun} records, not students.` : `Counts are of ${result.join.noun} records.`)}
          </p>
        ) : null}
        {result.note ? (
          <p className="fine" data-testid="result-note">
            {result.note}
          </p>
        ) : null}

        <div className="grid-wrap" tabIndex={0} aria-label="Results table, scrolls sideways on small screens">
          <table className="grid">
            <thead>
              <tr>
                {result.columns.map((c, i) => {
                  const active = sort.col === i;
                  const dir = active ? sort.dir : null;
                  return (
                    <th key={c.code + i} scope="col" aria-sort={dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : 'none'}>
                      <div className="th-inner">
                        <button
                          type="button"
                          className="th-sort"
                          title={`${c.code}: ${c.description}. Click to sort ascending, again for descending, again to clear.`}
                          onClick={() => {
                            setSort((s) => nextSortState(s, i));
                            setPage(1);
                          }}
                        >
                          <span className="th-name">
                            {c.heading}
                            <span aria-hidden="true" className="arrow">
                              {dir === 'asc' ? ' ▲' : dir === 'desc' ? ' ▼' : ''}
                            </span>
                          </span>
                          {c.heading !== c.code ? <span className="th-code">{c.code}</span> : null}
                        </button>
                        <button
                          type="button"
                          className={`th-filter ${filters[i]?.trim() ? 'on' : ''}`}
                          aria-label={`Filter ${c.heading}`}
                          aria-expanded={openFilter === i}
                          onClick={() => setOpenFilter(openFilter === i ? null : i)}
                        >
                          Filter
                        </button>
                      </div>
                      {openFilter === i ? (
                        <form
                          className="filter-pop"
                          onSubmit={(e) => {
                            e.preventDefault();
                            applyFilter(i);
                          }}
                        >
                          <label className="sr-only" htmlFor={`f-${i}`}>
                            Show rows where {c.heading} contains
                          </label>
                          <input
                            id={`f-${i}`}
                            autoFocus
                            value={draft[i] ?? filters[i] ?? ''}
                            onChange={(e) => setDraft((d) => ({ ...d, [i]: e.target.value }))}
                            placeholder="contains…"
                          />
                          <button type="submit" className="btn small-btn">
                            Filter
                          </button>
                          <button type="button" className="btn small-btn" onClick={() => clearFilter(i)}>
                            Clear
                          </button>
                        </form>
                      ) : null}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {view.rows.map((r, ri) => (
                <tr key={ri}>
                  {r.cells.map((cell, ci) => (
                    <td key={ci} className={result.columns[ci].type === 'number' ? 'num' : undefined}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
              {view.rows.length === 0 ? (
                <tr>
                  <td colSpan={result.columns.length} className="none">
                    No rows match the column filters. Use Clear to show every record again.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        {view.pages > 1 ? (
          <nav className="pager" aria-label="Result pages">
            <button type="button" className="btn small-btn" disabled={view.page <= 1} onClick={() => setPage(view.page - 1)}>
              Previous
            </button>
            <span>
              Page {view.page} of {view.pages}
            </span>
            <button type="button" className="btn small-btn" disabled={view.page >= view.pages} onClick={() => setPage(view.page + 1)}>
              Next
            </button>
          </nav>
        ) : null}

        {result.legend ? (
          <p className="fine" data-testid="legend">
            Codes in this result: {result.legend.join('; ')}.
          </p>
        ) : null}

        {exerciseNote ? (
          <p className={`exercise-note ${exerciseNote.pass ? 'pass' : 'try'}`} role="status">
            <strong>Exercise check:</strong> {exerciseNote.message}
          </p>
        ) : null}
        <p className="fine">Sorting and filtering here change only what you see. Close the window to return to your query, unchanged.</p>
      </div>
    </div>
  );
}
