import type { FilterEntry } from '../engine/filters';

interface BannerProps {
  filters: FilterEntry[];
  inView: number;
  onUndo: () => void;
  onReset: () => void;
}

export function describe(f: FilterEntry): string {
  if (f.origin === 'results') return `Kept from results: ${f.keys.length} student${f.keys.length === 1 ? '' : 's'} (${f.label})`;
  return `${f.kind === 'KEEP' ? 'Kept' : 'Skipped'} students matching: ${f.label}`;
}

/** Stays visible on every screen while any KEEP or SKIP filter is active. */
export function FilterBanner({ filters, inView, onUndo, onReset }: BannerProps) {
  if (filters.length === 0) return null;
  const kept = filters.some((f) => f.kind === 'KEEP');
  const skipped = filters.some((f) => f.kind === 'SKIP');
  const what = kept && skipped ? 'kept and skipped' : kept ? 'kept' : 'skipped';
  return (
    <div className="filter-banner" role="status" data-testid="filter-banner">
      <p>
        <strong>
          {filters.length} KEEP/SKIP filter{filters.length === 1 ? '' : 's'} active: students are being {what}.
        </strong>{' '}
        Every query in this lab sees only the {inView} student{inView === 1 ? '' : 's'} still in view. Reset when you are finished: in Aeries, data on
        every screen stays limited until you reset.
      </p>
      <div className="fb-actions">
        <button type="button" className="btn small-btn" onClick={onUndo}>
          Undo Last KEEP/SKIP
        </button>
        <button type="button" className="btn small-btn" onClick={onReset}>
          Reset
        </button>
      </div>
    </div>
  );
}

interface PanelProps {
  unlocked: boolean;
  doneCount: number;
  filters: FilterEntry[];
  inView: number | null;
}

export function FilterModePanel({ unlocked, doneCount, filters, inView }: PanelProps) {
  return (
    <section className="card" aria-labelledby="keep-skip-h" data-testid="keep-skip-panel">
      <h2 id="keep-skip-h">KEEP and SKIP practice mode</h2>
      {!unlocked ? (
        <p className="fine">
          Optional. Finish exercises 1 to 9 to unlock it ({doneCount} of 9 done). It simulates features that depend on Aeries permissions, so you can practice
          the idea before you need it.
        </p>
      ) : (
        <>
          <p className="fine">
            This mode simulates features that depend on Aeries permissions: the Beginning Query article says KEEP, SKIP and CHANGE are not available to
            teachers, while the KEEP and SKIP page lists no prerequisites. Your own account may differ. Type <span className="mono">KEEP STU IF condition</span> or{' '}
            <span className="mono">SKIP STU IF condition</span>. Run shows the matching students (KEEP shows the students kept, SKIP the students excluded) and
            adds the filter. Filters stack, and every later LIST or TOTAL, including two-table queries, sees only the students still in view. Related tables
            after STU are not supported here. Exercise checks ignore these filters.
          </p>
          {filters.length === 0 ? (
            <p>No filters yet. Every student is in view.</p>
          ) : (
            <>
              <p>
                <strong>Filter history, oldest first</strong> ({inView} student{inView === 1 ? '' : 's'} in view):
              </p>
              <ol className="filter-history" data-testid="filter-history">
                {filters.map((f) => (
                  <li key={f.id}>{describe(f)}</li>
                ))}
              </ol>
            </>
          )}
        </>
      )}
    </section>
  );
}
