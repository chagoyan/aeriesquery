import { useState } from 'react';
import { EXERCISES, exerciseDone, exerciseLocked, stepKey } from '../exercises/exercises';
import type { Question } from '../exercises/exercises';

interface ListProps {
  exId: number;
  onSelect: (id: number) => void;
  done: Record<string, boolean>;
  onResetProgress: () => void;
}

interface Props {
  exId: number;
  onSelect: (id: number) => void;
  done: Record<string, boolean>;
  queryPassed: Record<string, boolean>;
  feedback: { key: string; pass: boolean; message: string } | null;
  onLoadText: (text: string) => void;
  onAnswered: (key: string) => void;
  analysisReady: boolean;
  onOpenAnalysis: () => void;
  /** KEEP and SKIP practice mode is unlocked (exercises 1 to 9 done). */
  modeUnlocked: boolean;
}

function QuestionBox({ q, onCorrect }: { q: Question; onCorrect: () => void }) {
  const [choice, setChoice] = useState<number | null>(null);
  const [wrong, setWrong] = useState(false);
  return (
    <form
      className="question"
      onSubmit={(e) => {
        e.preventDefault();
        if (choice === null) return;
        if (choice === q.answer) onCorrect();
        else setWrong(true);
      }}
    >
      <fieldset>
        <legend>{q.text}</legend>
        {q.options.map((o, i) => (
          <label key={o} className="opt">
            <input
              type="radio"
              name="q"
              checked={choice === i}
              onChange={() => {
                setChoice(i);
                setWrong(false);
              }}
            />
            <span>{o}</span>
          </label>
        ))}
      </fieldset>
      <button type="submit" className="btn small-btn" disabled={choice === null}>
        Check answer
      </button>
      {wrong ? <p className="fb try">Not quite. Look at the results again and try another answer.</p> : null}
    </form>
  );
}

/** The exercise list in the sidebar. Picking one shows it in the exercise card under the Query box. */
export function ExerciseList({ exId, onSelect, done, onResetProgress }: ListProps) {
  return (
    <aside className="exercises" id="exercises" tabIndex={-1} aria-label="Exercises">
      <h2>Exercises</h2>
      <ol className="ex-list">
        {EXERCISES.map((e) => {
          const locked = exerciseLocked(e, done);
          const isDone = exerciseDone(e, done);
          return (
            <li key={e.id}>
              <button
                type="button"
                className={['ex-btn', isDone && !e.later ? 'done' : '', e.id === exId ? 'sel' : ''].filter(Boolean).join(' ')}
                aria-current={e.id === exId ? 'true' : undefined}
                onClick={() => onSelect(e.id)}
              >
                <span className="ex-num">{e.id}</span>
                <span className="ex-title">{e.title}</span>
                <span className="ex-badge">
                  {e.later ? (
                    `Phase ${e.later.phase}`
                  ) : locked ? (
                    'Locked'
                  ) : isDone ? (
                    <>
                      <span aria-hidden="true">✓ </span>Done
                    </>
                  ) : e.optional ? (
                    'Optional'
                  ) : (
                    ''
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <button type="button" className="link-btn" onClick={onResetProgress}>
        Reset exercise progress
      </button>
    </aside>
  );
}

/** The selected exercise: its task, hints and check feedback, shown right under the Query box. */
export function ExerciseCard({ exId, onSelect, done, queryPassed, feedback, onLoadText, onAnswered, analysisReady, onOpenAnalysis, modeUnlocked }: Props) {
  const ex = EXERCISES.find((e) => e.id === exId) ?? EXERCISES[0];
  const [reveal, setReveal] = useState<Record<string, { hint?: boolean; solution?: boolean }>>({});
  const current = ex.steps.findIndex((_, i) => !done[stepKey(ex.id, i)]);
  const complete = exerciseDone(ex, done);
  // The next unlocked exercise that is not finished: after this one first, then from the start.
  const at = EXERCISES.indexOf(ex);
  const open = (e: (typeof EXERCISES)[number]) => e !== ex && !e.later && !exerciseLocked(e, done) && !exerciseDone(e, done);
  const nextEx = EXERCISES.slice(at + 1).find(open) ?? EXERCISES.slice(0, at).find(open);

  return (
    <section className="card ex-detail" id="exercise-card" aria-labelledby="ex-card-title" data-testid="exercise-card">
      <div className="ex-card-head">
        <h2 id="ex-card-title">
          {ex.id}. {ex.title}
        </h2>
        <button
          type="button"
          className="link-btn narrow-only"
          onClick={() => {
            const el = document.getElementById('exercises');
            el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            el?.focus({ preventScroll: true });
          }}
        >
          All exercises
        </button>
      </div>
      <p>{ex.intro}</p>
      {ex.example && !ex.later && !exerciseLocked(ex, done) ? (
        <div className="tip-box ex-example" data-testid="ex-example">
          <p className="fine">Example</p>
          <p className="tip-example">
            <code className="mono">{ex.example.query}</code>
            <button type="button" className="btn small-btn" onClick={() => onLoadText(ex.example!.query)}>
              Load example
            </button>
          </p>
          <p className="fine">{ex.example.note}</p>
        </div>
      ) : null}

      {ex.later ? <p className="fine">{ex.later.note}</p> : null}
      {ex.id === 11 ? (
        <>
          <p className="sim-label" data-testid="sim-label">
            Simulator exercise. Not a paste-ready Aeries query.
          </p>
          {!exerciseLocked(ex, done) ? (
            <div className="step-actions">
              <button type="button" className="btn small-btn" onClick={onOpenAnalysis} data-testid="open-analysis">
                Open analysis panel
              </button>
              {!analysisReady ? <span className="fine">Run the step 1 query first; the panel reads that result.</span> : null}
            </div>
          ) : null}
        </>
      ) : null}
      {!ex.later && exerciseLocked(ex, done) ? (
        <p className="fine">Finish exercise {ex.unlockAfter} to open this one.</p>
      ) : null}

      {!ex.later && !exerciseLocked(ex, done)
        ? ex.steps.map((s, i) => {
            const key = stepKey(ex.id, i);
            const isDone = !!done[key];
            const isCurrent = i === current;
            const r = reveal[key] ?? {};
            if (!isCurrent && !isDone) return null;
            return (
              <div key={key} className={`step ${isDone ? 'done' : 'current'}`}>
                <p className="step-task">
                  <span className="step-mark" aria-hidden="true">
                    {isDone ? '✓' : ex.steps.length > 1 ? `${i + 1}.` : '→'}
                  </span>
                  <span>
                    {ex.steps.length > 1 ? <span className="sr-only">Step {i + 1}: </span> : null}
                    {s.task}
                    {isDone ? <span className="sr-only"> (done)</span> : null}
                  </span>
                </p>

                {isCurrent ? (
                  <>
                    <div className="step-actions">
                      {s.starter ? (
                        <button type="button" className="btn small-btn" onClick={() => onLoadText(s.starter!)}>
                          Load the broken query
                        </button>
                      ) : null}
                      <button type="button" className="btn small-btn" onClick={() => setReveal({ ...reveal, [key]: { ...r, hint: !r.hint } })}>
                        {r.hint ? 'Hide hint' : 'Hint'}
                      </button>
                      {s.noQuery ? null : (
                        <button type="button" className="btn small-btn" onClick={() => setReveal({ ...reveal, [key]: { ...r, solution: !r.solution } })}>
                          {r.solution ? 'Hide example solution' : 'Show example solution'}
                        </button>
                      )}
                    </div>
                    {r.hint ? <p className="hint">{s.hint}</p> : null}
                    {r.solution ? (
                      <div className="solution">
                        <code className="mono">{s.solution}</code>
                        <button type="button" className="btn small-btn" onClick={() => onLoadText(s.solution)}>
                          Put it in the query box
                        </button>
                      </div>
                    ) : null}
                    {feedback && feedback.key === key ? (
                      <p className={`fb ${feedback.pass ? 'pass' : 'try'}`} role="status">
                        {feedback.message}
                        {feedback.pass && s.afterPass ? ` ${s.afterPass}` : ''}
                      </p>
                    ) : s.noQuery ? null : (
                      <p className="fine">Run your query to check it against this task.</p>
                    )}
                    {s.question && (queryPassed[key] || s.noQuery) ? (
                      <QuestionBox q={s.question} onCorrect={() => onAnswered(key)} />
                    ) : null}
                  </>
                ) : null}
                {isDone && s.question ? <p className="fine">{s.question.explain}</p> : null}
              </div>
            );
          })
        : null}

      {complete ? (
        <div className="complete" role="status">
          <p>
            <strong>Exercise complete.</strong>
          </p>
          {nextEx ? (
            <button type="button" className="btn primary small-btn" onClick={() => onSelect(nextEx.id)}>
              Next: {nextEx.title}
            </button>
          ) : (
            <p className="fine">
              You have finished every exercise you can open.
              {modeUnlocked ? null : ' Finish exercises 1 to 9 to unlock KEEP and SKIP practice.'}
            </p>
          )}
        </div>
      ) : null}
    </section>
  );
}
