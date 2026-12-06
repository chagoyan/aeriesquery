import { useEffect, useRef, useState } from 'react';
import type { CapstoneView, SourceStatus } from '../engine/analysis';
import { ATTENDANCE_MIN_PERCENT, F_COUNT_MIN } from '../engine/analysis';
import { isoToUs } from '../engine/schema';

interface Props {
  /** The last STU GRD result as the panel sees it, or null before step 1 has run. */
  view: CapstoneView | null;
  /** The query behind that result and the settings it ran with, or null before step 1 has run. */
  source: SourceStatus | null;
  window: { start: string; end: string; schoolDays: number };
  onClose: () => void;
}

/** The separate simulator analysis panel for the capstone. It is not an Aeries screen. */
export function AnalysisDialog({ view, source, window: win, onClose }: Props) {
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window_addKey(onKey);
    return () => window_removeKey(onKey);
  }, [onClose]);

  const rows = view?.rows ?? null;
  const shown = rows ? rows.filter((r) => !onlyFlagged || r.flagged) : [];
  const flaggedCount = rows ? rows.filter((r) => r.flagged).length : 0;

  return (
    <div className="overlay" role="presentation">
      <div className="dialog results" role="dialog" aria-modal="true" aria-labelledby="analysis-title">
        <header className="dialog-head">
          <div>
            <h2 id="analysis-title">Simulator analysis panel</h2>
            <p className="sim-label">Simulator exercise. Not a paste-ready Aeries query.</p>
          </div>
          <button ref={closeRef} type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </header>

        {source ? (
          <div className="analysis-source" data-testid="analysis-source">
            <p>
              <strong>Reading the result of:</strong> <span className="mono">{source.query}</span>
            </p>
            <p className="fine">{source.context}</p>
            {source.newer ? (
              <p className="exercise-note try" role="status" data-testid="analysis-stale">
                {source.newer}
              </p>
            ) : null}
            {source.settingsChanged ? (
              <p className="exercise-note try" role="status" data-testid="analysis-settings-changed">
                {source.settingsChanged}
              </p>
            ) : null}
          </div>
        ) : null}

        {!view ? (
          <p>
            Run the step 1 query first (a LIST STU GRD query with results). The panel reads that result: each row is one class record, and the panel counts the
            distinct records for each student.
          </p>
        ) : !rows ? (
          <p className="exercise-note try" role="status" data-testid="analysis-warning">
            <strong>No students are flagged.</strong> The panel only flags from the step 1 result: exactly the F marks in marking period 1 (LIST STU GRD ... IF GRD.M1 = F).
            Your last result is not that: {view.check.extra} record{view.check.extra === 1 ? ' in it is' : 's in it are'} not M1 = F, and {view.check.missing} F record
            {view.check.missing === 1 ? ' is' : 's are'} missing. Run the step 1 query again, then reopen this panel.
          </p>
        ) : (
          <>
            <p data-testid="analysis-summary">
              <strong>
                {rows.length} student{rows.length === 1 ? '' : 's'} with F records in your last GRD result; {flaggedCount} flagged.
              </strong>{' '}
              Flag rule: attendance of at least {ATTENDANCE_MIN_PERCENT}.0% and {F_COUNT_MIN} or more F records. The unrounded ratio is compared. Reporting window:{' '}
              {isoToUs(win.start)} through {isoToUs(win.end)} ({win.schoolDays} school days, seeded).
            </p>
            <label className="check">
              <input type="checkbox" checked={onlyFlagged} onChange={(e) => setOnlyFlagged(e.target.checked)} />
              <span>Show only flagged students</span>
            </label>
            <div className="grid-wrap" tabIndex={0} aria-label="Analysis table, scrolls sideways on small screens">
              <table className="grid" data-testid="analysis-table">
                <thead>
                  <tr>
                    <th scope="col">ID</th>
                    <th scope="col">Student</th>
                    <th scope="col">Days present</th>
                    <th scope="col">Days enrolled</th>
                    <th scope="col">Attendance %</th>
                    <th scope="col">F count</th>
                    <th scope="col">Flagged</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.key} className={r.flagged ? 'flagged' : undefined}>
                      <td className="num">{r.id}</td>
                      <td>{r.name}</td>
                      <td className="num">{r.present}</td>
                      <td className="num">{r.enrolled}</td>
                      <td className="num">{r.percent}</td>
                      <td className="num">{r.fCount}</td>
                      <td title={r.reason}>
                        <strong>{r.flagged ? 'Yes' : 'No'}</strong> <span className="fine">{r.reason}</span>
                      </td>
                    </tr>
                  ))}
                  {shown.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="none">
                        No students to show.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </>
        )}

        <div className="fine">
          <p>
            <strong>How the numbers work.</strong> Days present and days enrolled are seeded figures, modeled on the Aeries Attendance History fields AHS.PR and
            AHS.EN. Official Aeries percentage queries calculate <span className="mono">(( 1.0 * AHS.PR/AHS.EN * 100 ))</span> and guard with{' '}
            <span className="mono">IF AHS.EN # 0</span>. You can run that query in this lab: the practice AHS table holds the same seeded figures, so it gives the
            same percentages (the panel shows one decimal). The panel itself does its arithmetic separately from the query engine. A student with 0 days
            enrolled shows &ldquo;n/a (0 days enrolled)&rdquo; and is never flagged. By default an F means an F in marking period 1.
          </p>
          <p>
            Real Aeries attendance percentages depend on how Attendance History is configured, which Aeries says should be updated nightly. Extended Student Fields
            that are based on attendance percentages depend on Analytics setup and read permission on ATT. Aeries has no standard attendance-percent field that this
            lab could use, so none is invented here.
          </p>
        </div>
      </div>
    </div>
  );
}

function window_addKey(fn: (e: KeyboardEvent) => void) {
  globalThis.addEventListener('keydown', fn);
}
function window_removeKey(fn: (e: KeyboardEvent) => void) {
  globalThis.removeEventListener('keydown', fn);
}
