import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { runQuery } from '../engine/evaluator';
import { insertToken } from '../engine/insert';
import type { InsertKind } from '../engine/insert';
import { nextStep } from '../engine/nextStep';
import { BASES, SIMULATED_TABLES } from '../engine/schema';
import { tokenize } from '../engine/tokenizer';
import type { Diagnostic, ResultSet } from '../engine/types';
import { CHECK, PRACTICE } from '../data/bundles';
import { LAB_TODAY } from '../data/helpers';
import { EXERCISES, exerciseDone, exerciseLocked, stepKey } from '../exercises/exercises';
import { checkStep } from '../exercises/checker';
import { capstoneView, expectedFailRecords, failRecordsFromResult, sourceStatus } from '../engine/analysis';
import type { CapstoneSource, FailRecord } from '../engine/analysis';
import { studentKey, isActive } from '../engine/evaluator';
import { HISTORY, HISTORY_WINDOW } from '../data/history';
import { AnalysisDialog } from './AnalysisDialog';
import { runKeepSkip } from '../engine/filters';
import type { FilterEntry } from '../engine/filters';
import { ExerciseCard, ExerciseList } from './ExercisePanel';
import { describe, FilterModePanel } from './FilterMode';
import { Panels } from './Panels';
import { ResultDialog } from './ResultDialog';
import { SavedDialog } from './SavedDialog';
import { KEYS, load, save } from './storage';
import type { SavedQuery } from './storage';

interface Feedback {
  key: string;
  pass: boolean;
  message: string;
}

function DiagnosticList({ items }: { items: Diagnostic[] }) {
  return (
    <ul className="diags" aria-live="polite">
      {items.map((d, i) => (
        <li key={i} className={`diag ${d.severity === 'info' ? 'info' : 'error'} kind-${d.kind}`}>
          <div className="diag-top">
            <strong>{d.message}</strong>
            <span className="tag">{d.wording}</span>
          </div>
          {d.detail ? <p>{d.detail}</p> : null}
        </li>
      ))}
    </ul>
  );
}

interface LabProps {
  filters: FilterEntry[];
  restrict: ReadonlySet<string> | null;
  inView: number | null;
  addFilter: (entry: Omit<FilterEntry, 'id'>) => void;
  resetFilters: () => void;
}

export function Lab({ filters, restrict, inView, addFilter, resetFilters }: LabProps) {
  const taRef = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState<string>(() => load<string>(KEYS.draft, ''));
  const [caret, setCaret] = useState<number>(0);
  const [includeInactive, setIncludeInactive] = useState(false);
  const [diagnostics, setDiagnostics] = useState<Diagnostic[] | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [result, setResult] = useState<ResultSet | null>(null);
  const [ranText, setRanText] = useState('');
  const [resultOpen, setResultOpen] = useState(false);
  const [dialog, setDialog] = useState<'save' | 'load' | null>(null);
  const [saved, setSaved] = useState<SavedQuery[]>(() => load<SavedQuery[]>(KEYS.saved, []));
  const [done, setDone] = useState<Record<string, boolean>>(() => load(KEYS.progress, {}));
  const [queryPassed, setQueryPassed] = useState<Record<string, boolean>>({});
  const [exId, setExId] = useState<number>(() => load<number>(KEYS.exercise, 1));
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  // The last LIST STU GRD result, for the capstone panel, with the query and settings that produced it.
  const [lastGrd, setLastGrd] = useState<{ fails: FailRecord[]; source: CapstoneSource } | null>(null);
  // Counts every press of Run, so the panel can tell when something else has run since its result.
  const [runCount, setRunCount] = useState(0);
  const [analysisOpen, setAnalysisOpen] = useState(false);
  const [resultKind, setResultKind] = useState<'query' | 'filter'>('query');
  const [previewNote, setPreviewNote] = useState<string | null>(null);

  useEffect(() => {
    save(KEYS.draft, text);
  }, [text]);
  useEffect(() => {
    save(KEYS.progress, done);
  }, [done]);
  useEffect(() => {
    save(KEYS.exercise, exId);
  }, [exId]);

  const step = useMemo(() => nextStep(text, Math.min(caret, text.length)), [text, caret]);
  const { hasTable, base, path } = useMemo(() => {
    const t = tokenize(text).tokens;
    const has = t.length >= 2 && BASES.includes(t[1].text.toUpperCase() as never);
    const tables: string[] = [];
    for (let i = 2; has && i < t.length && !t[i].quoted && SIMULATED_TABLES.includes(t[i].text.toUpperCase() as never) && t[i].text.toUpperCase() !== t[1].text.toUpperCase(); i++) tables.push(t[i].text.toUpperCase());
    return { hasTable: has, base: has ? t[1].text.toUpperCase() : 'STU', path: tables };
  }, [text]);

  const unlocked = [1, 2, 3, 4, 5, 6, 7, 8, 9].every((id) => {
    const ex = EXERCISES.find((e) => e.id === id);
    return !!ex && exerciseDone(ex, done);
  });
  const doneCount = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((id) => {
    const ex = EXERCISES.find((e) => e.id === id);
    return !!ex && exerciseDone(ex, done);
  }).length;

  const exercise = EXERCISES.find((e) => e.id === exId) ?? EXERCISES[0];
  const currentIdx = exercise.steps.findIndex((_, i) => !done[stepKey(exercise.id, i)]);
  const currentStep = !exercise.later && !exerciseLocked(exercise, done) && currentIdx >= 0 ? exercise.steps[currentIdx] : null;
  const currentKey = currentStep ? stepKey(exercise.id, currentIdx) : null;

  const focusAt = useCallback((pos: number) => {
    requestAnimationFrame(() => {
      const ta = taRef.current;
      if (!ta) return;
      ta.focus();
      ta.setSelectionRange(pos, pos);
      setCaret(pos);
    });
  }, []);

  const syncCaret = () => {
    const ta = taRef.current;
    if (ta) setCaret(ta.selectionStart ?? ta.value.length);
  };

  const onInsert = (kind: InsertKind, token: string) => {
    const ta = taRef.current;
    const pos = ta ? ta.selectionStart : text.length;
    const r = insertToken(text, pos, kind, token);
    setText(r.text);
    setNote(r.hint ?? null);
    focusAt(r.caret);
  };

  const run = () => {
    setNote(null);
    const runNo = runCount + 1;
    setRunCount(runNo);
    const first = tokenize(text).tokens[0]?.text.toUpperCase();
    if (first === 'KEEP' || first === 'SKIP') {
      setResultKind('filter');
      if (!unlocked) {
        setDiagnostics([
          {
            kind: 'unsupported',
            severity: 'error',
            wording: 'Simulator wording',
            message: `${first} is part of the KEEP and SKIP practice mode`,
            detail: `Finish exercises 1 to 9 to unlock it (${doneCount} of 9 done).`,
          },
        ]);
        setResult(null);
        return;
      }
      const fr = runKeepSkip(text, { includeInactive, today: LAB_TODAY, data: PRACTICE.students, grades: PRACTICE.grades, att: PRACTICE.att, sec: PRACTICE.sec, mst: PRACTICE.mst, crs: PRACTICE.crs, tch: PRACTICE.tch, ahs: PRACTICE.ahs, cse: PRACTICE.cse, fof: PRACTICE.fof, fap: PRACTICE.fap, con: PRACTICE.con, tst: PRACTICE.tst, flg: PRACTICE.flg, restrict });
      setDiagnostics(fr.diagnostics);
      if (fr.ok && fr.entry && fr.result) {
        addFilter(fr.entry);
        setResult(fr.result);
        setRanText(text);
        const n = fr.result.rows.length;
        setPreviewNote(
          fr.kind === 'KEEP'
            ? `KEEP added. These ${n} student${n === 1 ? ' is' : 's are'} kept; everyone else is now out of view.`
            : `SKIP added. These ${n} student${n === 1 ? ' is' : 's are'} excluded from view.`,
        );
        setResultOpen(true);
      } else {
        setResult(null);
      }
      return;
    }
    setResultKind('query');
    setPreviewNote(null);
    const out = runQuery(text, { includeInactive, today: LAB_TODAY, data: PRACTICE.students, grades: PRACTICE.grades, att: PRACTICE.att, sec: PRACTICE.sec, mst: PRACTICE.mst, crs: PRACTICE.crs, tch: PRACTICE.tch, ahs: PRACTICE.ahs, cse: PRACTICE.cse, fof: PRACTICE.fof, fap: PRACTICE.fap, con: PRACTICE.con, tst: PRACTICE.tst, flg: PRACTICE.flg, restrict });
    setDiagnostics(out.diagnostics);
    if (out.ok && out.result && out.result.command === 'LIST' && out.result.join?.tables.length === 1 && out.result.join.tables[0] === 'GRD') {
      setLastGrd({ fails: failRecordsFromResult(out.result), source: { query: text, run: runNo, includeInactive, filterCount: filters.length, restrict } });
    }
    if (out.ok && out.result && out.result.rows.length > 0) {
      setResult(out.result);
      setRanText(text);
      setResultOpen(true);
    } else {
      setResult(null);
    }
    if (currentStep && currentKey && !currentStep.noQuery) {
      const c = checkStep(currentStep, text, includeInactive, [PRACTICE, CHECK], LAB_TODAY);
      const message = filters.length > 0 ? `${c.message} (Exercise checks ignore KEEP and SKIP filters.)` : c.message;
      setFeedback({ key: currentKey, pass: c.pass, message });
      if (c.pass) {
        if (currentStep.question) setQueryPassed((p) => ({ ...p, [currentKey]: true }));
        else setDone((d) => ({ ...d, [currentKey]: true }));
      }
    }
  };

  const analysis = useMemo(() => {
    if (!analysisOpen || !lastGrd) return null;
    const src = lastGrd.source;
    const inView = new Set(PRACTICE.students.filter((s) => (src.includeInactive || isActive(s)) && (!src.restrict || src.restrict.has(studentKey(s)))).map(studentKey));
    return {
      view: capstoneView(lastGrd.fails, expectedFailRecords(PRACTICE.grades, inView), PRACTICE.students, HISTORY),
      source: sourceStatus(src, inView.size, { run: runCount, includeInactive, restrict }),
    };
  }, [analysisOpen, lastGrd, runCount, includeInactive, restrict]);

  const keepFromResults = () => {
    if (!result) return;
    const keys = [...new Set(result.rows.map((r) => r.key).filter((k): k is string => !!k))];
    if (keys.length === 0) return;
    addFilter({ kind: 'KEEP', origin: 'results', label: ranText.trim(), keys });
    setResultOpen(false);
    setNote(`Kept ${keys.length} student${keys.length === 1 ? '' : 's'} from the results. Use Reset when you are finished.`);
    requestAnimationFrame(() => taRef.current?.focus());
  };

  const newQuery = () => {
    setText('');
    setDiagnostics(null);
    setResult(null);
    setNote(null);
    focusAt(0);
  };

  const loadText = (t: string) => {
    setText(t);
    setDiagnostics(null);
    setNote(null);
    focusAt(t.length);
  };

  const closeResult = () => {
    setResultOpen(false);
    requestAnimationFrame(() => taRef.current?.focus());
  };

  const writeSaved = (next: SavedQuery[]) => {
    setSaved(next);
    save(KEYS.saved, next);
  };

  const selectExercise = (id: number) => {
    setExId(id);
    setFeedback(null);
    // The exercise shows in the card under the Query box. Bring it into view if it is off screen (always on a phone,
    // where the list is at the bottom of the page).
    requestAnimationFrame(() => document.getElementById('exercise-card')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  };

  return (
    <div className="lab">
      <main className="workspace" aria-label="Query workspace">
        <section className="editor card" aria-label="Query">
          <div className="editor-head">
            <h2>Query</h2>
            <span className="fine">Type a query, or build it by clicking. Click any ? for help with an example.</span>
          </div>
          <label htmlFor="query-box" className="sr-only">
            Query statement
          </label>
          <textarea
            id="query-box"
            ref={taRef}
            className="query-box mono"
            value={text}
            rows={4}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            placeholder="LIST STU ID LN FN"
            onChange={(e) => {
              setText(e.target.value);
              setCaret(e.target.selectionStart);
              setNote(null);
            }}
            onKeyUp={syncCaret}
            onClick={syncCaret}
            onSelect={syncCaret}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                run();
              }
            }}
          />

          <div className="status-row">
            <p className="status" aria-live="polite" data-testid="status-line">
              <span className="status-msg">{step.message}</span>
              <span className={`tag ${step.wording === 'Aeries wording' ? 'tag-official' : 'tag-sim'}`}>{step.wording}</span>
            </p>
            <label className="check">
              <input type="checkbox" checked={includeInactive} onChange={(e) => setIncludeInactive(e.target.checked)} />
              <span>Include Inactive Students</span>
            </label>
          </div>
          {note ? (
            <p className="note" role="status">
              {note}
            </p>
          ) : null}

          <div className="actions">
            <button type="button" className="btn" onClick={newQuery}>
              New
            </button>
            <button type="button" className="btn primary" onClick={run}>
              Run
            </button>
            <button type="button" className="btn" onClick={() => setDialog('save')}>
              Save
            </button>
            <button type="button" className="btn" onClick={() => setDialog('load')}>
              Load
            </button>
            <button
              type="button"
              className="btn"
              title="Clear every KEEP and SKIP filter"
              onClick={() => {
                resetFilters();
                setNote(filters.length > 0 ? 'Reset: every student is back in view.' : 'There are no KEEP or SKIP filters to reset.');
              }}
            >
              Reset
            </button>
            {result ? (
              <button type="button" className="btn" onClick={() => setResultOpen(true)}>
                Show results
              </button>
            ) : null}
            <span className="fine kbd">Ctrl or Cmd + Enter runs the query</span>
          </div>
        </section>

        {diagnostics && diagnostics.length > 0 ? (
          <section className="card diag-card" aria-label="Messages about your query">
            <DiagnosticList items={diagnostics} />
          </section>
        ) : null}

        <ExerciseCard
          exId={exId}
          onSelect={selectExercise}
          done={done}
          queryPassed={queryPassed}
          feedback={feedback}
          onLoadText={loadText}
          onAnswered={(key) => setDone((d) => ({ ...d, [key]: true }))}
          analysisReady={lastGrd !== null}
          onOpenAnalysis={() => setAnalysisOpen(true)}
          modeUnlocked={unlocked}
        />

        {/* While KEEP and SKIP are locked, their card waits below the panels so it does not take a row near the top. */}
        {unlocked ? <FilterModePanel unlocked={unlocked} doneCount={doneCount} filters={filters} inView={inView} /> : null}

        <Panels onTry={(t) => { loadText(t); setNote('Example loaded. Press Run to see it.'); }} hasTable={hasTable} base={base} path={path} modeUnlocked={unlocked} highlight={step.highlight} onInsert={onInsert} onNote={setNote} />

        {unlocked ? null : <FilterModePanel unlocked={unlocked} doneCount={doneCount} filters={filters} inView={inView} />}
      </main>

      <ExerciseList
        exId={exId}
        onSelect={selectExercise}
        done={done}
        onResetProgress={() => {
          setDone({});
          setQueryPassed({});
          setFeedback(null);
          setExId(1);
        }}
      />

      {analysisOpen ? (
        <AnalysisDialog
          view={analysis?.view ?? null}
          source={analysis?.source ?? null}
          window={HISTORY_WINDOW}
          onClose={() => {
            setAnalysisOpen(false);
            requestAnimationFrame(() => taRef.current?.focus());
          }}
        />
      ) : null}

      {resultOpen && result ? (
        <ResultDialog
          result={result}
          queryText={ranText}
          onClose={closeResult}
          exerciseNote={resultKind === 'query' && feedback && feedback.key === currentKey ? { pass: feedback.pass, message: feedback.message } : null}
          previewNote={resultKind === 'filter' ? previewNote : null}
          filterSummary={filters.length > 0 ? `${filters.length} KEEP/SKIP filter${filters.length === 1 ? '' : 's'} active (${inView} student${inView === 1 ? '' : 's'} in view). Latest: ${describe(filters[filters.length - 1])}` : null}
          onKeepStudents={unlocked && resultKind === 'query' && result.command === 'LIST' && !result.join ? keepFromResults : null}
        />
      ) : null}

      {dialog ? (
        <SavedDialog
          mode={dialog}
          currentText={text}
          saved={saved}
          onClose={() => {
            setDialog(null);
            requestAnimationFrame(() => taRef.current?.focus());
          }}
          onSave={(name) => {
            const entry: SavedQuery = { name, text, savedAt: Date.now() };
            writeSaved([...saved.filter((q) => q.name.toLowerCase() !== name.toLowerCase()), entry].sort((a, b) => a.name.localeCompare(b.name)));
            setDialog(null);
            setNote(`Saved "${name}".`);
          }}
          onLoad={(q) => {
            setDialog(null);
            loadText(q.text);
            setNote(`Loaded "${q.name}". It has not been run.`);
          }}
          onDelete={(name) => writeSaved(saved.filter((q) => q.name !== name))}
        />
      ) : null}
    </div>
  );
}
