import type { AhsRec, Student } from './types';
import { studentKey } from './evaluator';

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
 * It does not parse Aeries math or read an AHS table; the arithmetic is done here in code.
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
