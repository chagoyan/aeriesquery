import { runQuery } from '../engine/evaluator';
import type { Bundle, Dataset, ResultSet, RunOutput } from '../engine/types';
import type { Step } from './exercises';

export interface CheckResult {
  pass: boolean;
  message: string;
}

function project(result: ResultSet, codes: string[]): { rows: string[][]; missing: string[] } {
  const idx = codes.map((c) => result.columns.findIndex((col) => col.code === c));
  const missing = codes.filter((_, i) => idx[i] < 0);
  if (missing.length > 0) return { rows: [], missing };
  return { rows: result.rows.map((r) => idx.map((i) => r.cells[i])), missing };
}

function asMultiset(rows: string[][]): string[] {
  return rows.map((r) => r.join('\u0001')).sort();
}

function sameSequence(a: string[][], b: string[][]): boolean {
  return a.length === b.length && a.every((r, i) => r.join('\u0001') === b[i].join('\u0001'));
}

function sameMultiset(a: string[][], b: string[][]): boolean {
  const x = asMultiset(a);
  const y = asMultiset(b);
  return x.length === y.length && x.every((v, i) => v === y[i]);
}

/**
 * Grades the query engine's output at Run time. It never looks at the learner's grid sorting or
 * column filters, so clicking a column header cannot pass an exercise that asks for BY.
 * The query runs against every data set given; the practice data and a second, different set
 * are used so a wrong condition cannot pass because it happens to match the same rows once.
 */
function asBundle(d: Dataset | Bundle): Bundle {
  return Array.isArray(d) ? { students: d, grades: [], att: [] } : d;
}

export function checkStep(step: Step, text: string, includeInactive: boolean, datasets: (Dataset | Bundle)[], today: string): CheckResult {
  const needsInactive = step.includeInactive === true;

  for (let d = 0; d < datasets.length; d++) {
    const b = asBundle(datasets[d]);
    const learner: RunOutput = runQuery(text, { includeInactive, today, data: b.students, grades: b.grades, att: b.att, sec: b.sec, mst: b.mst, crs: b.crs, tch: b.tch, ahs: b.ahs, cse: b.cse, fof: b.fof, fap: b.fap, con: b.con, tst: b.tst, flg: b.flg });
    if (!learner.ok || !learner.result) {
      const first = learner.diagnostics.find((x) => x.severity === 'error');
      return { pass: false, message: `Fix the error first: ${first ? first.message : 'the query does not run.'}` };
    }
    if (needsInactive && !includeInactive) {
      return { pass: false, message: 'This step needs the Include Inactive Students box ticked. Tick it and run the query again.' };
    }
    const expected = runQuery(step.solution, { includeInactive: needsInactive, today, data: b.students, grades: b.grades, att: b.att, sec: b.sec, mst: b.mst, crs: b.crs, tch: b.tch, ahs: b.ahs, cse: b.cse, fof: b.fof, fap: b.fap, con: b.con, tst: b.tst, flg: b.flg });
    if (!expected.ok || !expected.result) {
      return { pass: false, message: 'This exercise could not be checked (its reference query does not run).' };
    }

    const got = project(learner.result, step.required);
    if (got.missing.length > 0) {
      const exact = got.missing.some((m) => m.startsWith('((')) ? ' Write the calculation exactly as the task shows it.' : '';
      return { pass: false, message: `Your result is missing ${got.missing.length === 1 ? 'a column' : 'columns'}: ${got.missing.join(', ')}.${exact}` };
    }
    const want = project(expected.result, step.required).rows;

    if (!sameMultiset(got.rows, want)) {
      const hint = !needsInactive && includeInactive ? ' Include Inactive Students is ticked, but this step asks for active students only.' : '';
      const broken = learner.diagnostics.find((x) => /does not relate/.test(x.message));
      if (broken) return { pass: false, message: `Your query returns no data: ${broken.message}. Check the order of the tables.` };
      const total = learner.result.command === 'TOTAL';
      const what = total ? 'counts' : 'records';
      const fix = total ? 'Check which records you are counting: the tables, the condition and the BY fields.' : 'Re-read the condition.';
      if (d === 0) {
        return { pass: false, message: `Not quite: the ${what} your query returns do not match the task. ${fix}${hint}` };
      }
      return {
        pass: false,
        message: `Close, but on a second set of students your query returns different ${what} from the task. ${total ? fix : 'Re-check your condition.'}` + hint,
      };
    }
    if (step.ordered && !sameSequence(got.rows, want)) {
      return { pass: false, message: 'You have the right records, but the sort order is not what the task asks for.' };
    }
  }
  return { pass: true, message: 'Correct.' };
}
