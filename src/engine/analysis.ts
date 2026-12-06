import type { AhsRec, GradeRec, ResultSet, Student } from './types';
import { gradeRecKey, studentKey } from './evaluator';

/** The capstone's flag rule: attendance at least 90.0% AND two or more F marks (thresholds are Simulator-assumed). */
export const ATTENDANCE_MIN_PERCENT = 90;
export const F_COUNT_MIN = 2;

/** Attendance percent text with one decimal, from whole numbers (no floating-point drift). Zero enrolled never divides. */
export function percentText(present: number, enrolled: number): string {
  if (enrolled <= 0) return 'n/a (0 days enrolled)';
  const tenths = Math.round((present * 1000) / enrolled);
  return `${(tenths / 10).toFixed(1)}`;
}

/** Compares the UNROUNDED ratio: present / enrolled >= 90 / 100, by integer arithmetic. Zero enrolled is never flagged. */
export function meetsAttendance(present: number, enrolled: number): boolean {
  return enrolled > 0 && present * 100 >= ATTENDANCE_MIN_PERCENT * enrolled;
}

export function isFlagged(present: number, enrolled: number, fCount: number): boolean {
  return meetsAttendance(present, enrolled) && fCount >= F_COUNT_MIN;
}

export interface FailRecord {
  /** School + student number key of the student. */
  key: string;
  /** Identity of the failing class record (one GRD row is one class record). */
  rec: string;
}

export interface AnalysisRow {
  key: string;
  id: number;
  name: string;
  present: number;
  enrolled: number;
  percent: string;
  fCount: number;
  flagged: boolean;
  reason: string;
}

/**
 * The simulator analysis panel. It counts DISTINCT failing class records per student, so a record that appears twice
 * in a result counts once, and combines that count with the seeded attendance-history figures.
 * The arithmetic is done here in code, separately from the query engine (which has its own AHS table and math). The seeded
 * history holds the same days present and enrolled as the practice AHS rows, so an AHS percentage query gives the same figures.
 */
export function analyze(fails: FailRecord[], students: Student[], history: AhsRec[]): AnalysisRow[] {
  const perStudent = new Map<string, Set<string>>();
  for (const f of fails) {
    const set = perStudent.get(f.key) ?? new Set<string>();
    set.add(f.rec);
    perStudent.set(f.key, set);
  }
  const byKey = new Map(students.map((s) => [studentKey(s), s]));
  const hist = new Map(history.map((h) => [studentKey(h), h]));
  const rows: AnalysisRow[] = [];
  for (const [key, recs] of perStudent) {
    const s = byKey.get(key);
    if (!s) continue;
    const h = hist.get(key);
    const present = h ? h.pr : 0;
    const enrolled = h ? h.en : 0;
    const fCount = recs.size;
    const flagged = isFlagged(present, enrolled, fCount);
    let reason: string;
    if (enrolled <= 0) reason = 'Attendance cannot be worked out with 0 days enrolled, so the student is not flagged.';
    else if (flagged) reason = `Attendance is at least ${ATTENDANCE_MIN_PERCENT}% and there are ${fCount} F marks.`;
    else if (!meetsAttendance(present, enrolled) && fCount < F_COUNT_MIN) reason = `Below ${ATTENDANCE_MIN_PERCENT}% attendance and fewer than ${F_COUNT_MIN} F marks.`;
    else if (!meetsAttendance(present, enrolled)) reason = `Attendance is below ${ATTENDANCE_MIN_PERCENT}% (compared unrounded).`;
    else reason = `Only ${fCount} F mark; the rule needs ${F_COUNT_MIN} or more.`;
    rows.push({ key, id: s.id, name: `${s.ln}, ${s.fn}`, present, enrolled, percent: percentText(present, enrolled), fCount, flagged, reason });
  }
  return rows.sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()) || a.id - b.id);
}

export interface ResultCheck {
  missing: number;
  extra: number;
}

/** Compares the learner's failing records with every M1 = F record in view, so the panel can warn when step 1 was not the F query. */
export function compareWithExpected(learnerRecs: string[], expectedRecs: string[]): ResultCheck {
  const got = new Set(learnerRecs);
  const want = new Set(expectedRecs);
  return { missing: [...want].filter((r) => !got.has(r)).length, extra: [...got].filter((r) => !want.has(r)).length };
}

/** The records the panel reads from a LIST STU GRD result: one per result row, whatever its mark. */
export function failRecordsFromResult(result: ResultSet): FailRecord[] {
  return result.rows.filter((r) => r.key && r.rec).map((r) => ({ key: r.key as string, rec: r.rec as string }));
}

/** Every M1 = F class record of the students in view (Include Inactive and KEEP/SKIP applied): what step 1 returns. */
export function expectedFailRecords(grades: GradeRec[], inView: ReadonlySet<string>): string[] {
  return grades.filter((g) => g.m1 === 'F' && inView.has(studentKey(g))).map(gradeRecKey);
}

export interface CapstoneView {
  check: ResultCheck;
  /** The last result is exactly the M1 = F records in view. */
  valid: boolean;
  /** The panel table, or null when the result is not valid: the panel never flags anyone from other records. */
  rows: AnalysisRow[] | null;
}

/**
 * What the panel shows for the last STU GRD result. Flags come only from a result that is exactly the M1 = F records in
 * view. A result with other marks, or with F records missing, gets the comparison and no table, so a D, an unfiltered
 * list or a partial list can never produce an intervention flag (Simulator-assumed behavior of this lab's panel).
 */
export function capstoneView(fails: FailRecord[], expected: string[], students: Student[], history: AhsRec[]): CapstoneView {
  const check = compareWithExpected(fails.map((f) => f.rec), expected);
  const valid = check.missing === 0 && check.extra === 0;
  return { check, valid, rows: valid ? analyze(fails, students, history) : null };
}

/** The query behind the result the panel reads, and the settings it ran with. */
export interface CapstoneSource {
  /** The query text that produced the result. */
  query: string;
  /** Which Run produced it. Every press of Run counts, including queries with errors and KEEP or SKIP. */
  run: number;
  includeInactive: boolean;
  /** KEEP/SKIP filters active when it ran, and the students they left in view (null when there were none). */
  filterCount: number;
  restrict: ReadonlySet<string> | null;
}

export interface SourceStatus {
  /** The query, on one line. */
  query: string;
  /** The settings the query ran with, in one sentence. */
  context: string;
  /** Set when something else has run since: the panel is not reading the latest query. */
  newer: string | null;
  /** Set when Include Inactive or the KEEP/SKIP filters are different now from when the query ran. */
  settingsChanged: string | null;
}

function sameStudents(a: ReadonlySet<string> | null, b: ReadonlySet<string> | null): boolean {
  if (a === b) return true;
  if (!a || !b || a.size !== b.size) return false;
  for (const k of a) if (!b.has(k)) return false;
  return true;
}

/**
 * What the panel says about the result it reads, so an earlier result is never mistaken for the latest query.
 * inView is the number of students the query could see (Include Inactive and filters applied when it ran).
 */
export function sourceStatus(
  src: CapstoneSource,
  inView: number,
  now: { run: number; includeInactive: boolean; restrict: ReadonlySet<string> | null },
): SourceStatus {
  const filters = src.filterCount === 0 ? 'no KEEP/SKIP filters' : `${src.filterCount} KEEP/SKIP filter${src.filterCount === 1 ? '' : 's'}`;
  const context = `Ran with Include Inactive ${src.includeInactive ? 'on' : 'off'} and ${filters}: ${inView} student${inView === 1 ? '' : 's'} in view.`;
  const newer =
    now.run > src.run
      ? 'This is not your latest query. You have run something else since, and the panel keeps reading this result until another LIST STU GRD query runs without errors.'
      : null;
  const changed = [now.includeInactive !== src.includeInactive ? 'Include Inactive' : null, sameStudents(now.restrict, src.restrict) ? null : 'the KEEP/SKIP filters'].filter(
    (x): x is string => x !== null,
  );
  const settingsChanged =
    changed.length === 0
      ? null
      : `${changed.join(' and ').replace(/^the/, 'The')} ${changed.length === 1 && changed[0] === 'Include Inactive' ? 'has' : 'have'} changed since this query ran. The panel uses the settings it ran with. Run the step 1 query again to use the current ones.`;
  return { query: src.query.trim().replace(/\s+/g, ' '), context, newer, settingsChanged };
}
