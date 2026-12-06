import { describe, expect, it } from 'vitest';
import { analyze, compareWithExpected, isFlagged, meetsAttendance, percentText } from '../src/engine/analysis';
import { studentKey } from '../src/engine/evaluator';
import { runQuery } from '../src/engine/evaluator';
import type { AhsRec, GradeRec, Student } from '../src/engine/types';
import { ahs, grd, stu } from '../src/data/helpers';
import { GRADES } from '../src/data/grades';
import { HISTORY, HISTORY_WINDOW } from '../src/data/history';
import { STUDENTS } from '../src/data/students';
import { TODAY } from './fixtures';

// Hand-computed capstone cases. Percentages worked out by hand:
//  162/180 = 90.000 -> 90.0 | 161/180 = 89.444 -> 89.4 | 150/180 = 83.333 -> 83.3 | 163/180 = 90.555 -> 90.6
//  1799/2000 = 89.95 (rounds to 90.0 but is below 90) | 180/180 = 100.0
const S: Student[] = [
  stu('100', 1, 1, 'Exact', 'Ann', '', 'F', 11, '2009-01-01', 'g', 1),
  stu('100', 2, 2, 'Below', 'Bob', '', 'M', 11, '2009-01-01', 'g', 1),
  stu('100', 3, 3, 'OneF', 'Cy', '', 'M', 11, '2009-01-01', 'g', 1),
  stu('100', 4, 4, 'TwoFLow', 'Di', '', 'F', 11, '2009-01-01', 'g', 1),
  stu('100', 5, 5, 'Zero', 'Ed', '', 'M', 11, '2009-01-01', 'g', 1),
  stu('100', 6, 6, 'Above', 'Flo', '', 'F', 11, '2009-01-01', 'g', 1),
  stu('100', 7, 7, 'Trap', 'Gus', '', 'M', 11, '2009-01-01', 'g', 1),
  stu('100', 8, 8, 'Three', 'Hal', '', 'M', 11, '2009-01-01', 'g', 1),
  stu('200', 1, 9, 'Other', 'Ivy', '', 'F', 11, '2009-01-01', 'g', 1), // shares student number 1 with Exact
];
const fs = (sn: number, n: number, sc = '100'): GradeRec[] =>
  Array.from({ length: n }, (_, i) => grd(sc, sn, i + 1, `C${i}`, 1, 5, 'F', 'A'));
const G: GradeRec[] = [...fs(1, 2), ...fs(2, 2), ...fs(3, 1), ...fs(4, 2), ...fs(5, 2), ...fs(6, 2), ...fs(7, 2), ...fs(8, 3), ...fs(1, 1, '200')];
const H: AhsRec[] = [
  ahs('100', 1, 180, 162),
  ahs('100', 2, 180, 161),
  ahs('100', 3, 180, 150),
  ahs('100', 4, 180, 150),
  ahs('100', 5, 0, 0),
  ahs('100', 6, 180, 163),
  ahs('100', 7, 2000, 1799),
  ahs('100', 8, 180, 180),
  ahs('200', 1, 180, 100),
];
const failsFor = (g: GradeRec[]) => g.map((r) => ({ key: studentKey(r), rec: `${studentKey(r)}|${r.pd}|${r.cn}|${r.se}` }));

describe('percent text and the flag rule', () => {
  it('shows one decimal from whole numbers', () => {
    expect(percentText(162, 180)).toBe('90.0');
    expect(percentText(161, 180)).toBe('89.4');
    expect(percentText(150, 180)).toBe('83.3');
    expect(percentText(163, 180)).toBe('90.6');
    expect(percentText(180, 180)).toBe('100.0');
    expect(percentText(0, 0)).toBe('n/a (0 days enrolled)');
  });
  it('compares the unrounded ratio: exactly 90 qualifies, 89.95 shows as 90.0 but does not', () => {
    expect(meetsAttendance(162, 180)).toBe(true);
    expect(meetsAttendance(161, 180)).toBe(false);
    expect(percentText(1799, 2000)).toBe('90.0');
    expect(meetsAttendance(1799, 2000)).toBe(false);
    expect(meetsAttendance(1800, 2000)).toBe(true);
  });
  it('zero days enrolled never divides and is never flagged', () => {
    expect(meetsAttendance(0, 0)).toBe(false);
    expect(isFlagged(0, 0, 5)).toBe(false);
  });
  it('needs two or more Fs', () => {
    expect(isFlagged(180, 180, 1)).toBe(false);
    expect(isFlagged(180, 180, 2)).toBe(true);
  });
});

describe('the analysis panel table', () => {
  const rows = analyze(failsFor(G), S, H);
  const byName = (n: string) => rows.find((r) => r.name.startsWith(n))!;
  it('reproduces every required case', () => {
    expect(byName('Exact')).toMatchObject({ present: 162, enrolled: 180, percent: '90.0', fCount: 2, flagged: true });
    expect(byName('Below')).toMatchObject({ percent: '89.4', fCount: 2, flagged: false });
    expect(byName('OneF')).toMatchObject({ percent: '83.3', fCount: 1, flagged: false });
    expect(byName('TwoFLow')).toMatchObject({ percent: '83.3', fCount: 2, flagged: false });
    expect(byName('Zero')).toMatchObject({ percent: 'n/a (0 days enrolled)', fCount: 2, flagged: false });
    expect(byName('Above')).toMatchObject({ percent: '90.6', fCount: 2, flagged: true });
    expect(byName('Trap')).toMatchObject({ percent: '90.0', fCount: 2, flagged: false });
    expect(byName('Three')).toMatchObject({ percent: '100.0', fCount: 3, flagged: true });
  });
  it('flags exactly the right students', () => {
    expect(rows.filter((r) => r.flagged).map((r) => r.name).sort()).toEqual(['Above, Flo', 'Exact, Ann', 'Three, Hal']);
  });
  it('sorts by last name then first name, and never mixes schools that share student number 1', () => {
    expect(rows.map((r) => r.name)).toEqual(['Above, Flo', 'Below, Bob', 'Exact, Ann', 'OneF, Cy', 'Other, Ivy', 'Three, Hal', 'Trap, Gus', 'TwoFLow, Di', 'Zero, Ed']);
    expect(byName('Other')).toMatchObject({ present: 100, enrolled: 180, fCount: 1 }); // not Exact's 162/180
    expect(byName('Exact').fCount).toBe(2);
  });
  it('counts distinct class records: a record repeated in a result counts once', () => {
    const dup = [...failsFor(fs(1, 2)), ...failsFor(fs(1, 2))];
    expect(analyze(dup, S, H)[0].fCount).toBe(2);
  });
  it('gives each flagged or unflagged row a plain-language reason', () => {
    expect(byName('Zero').reason).toMatch(/0 days enrolled/);
    expect(byName('OneF').reason).toMatch(/needs 2 or more|fewer than 2/);
    expect(byName('Trap').reason).toMatch(/unrounded/);
  });
});

describe('end to end: the learner query result feeds the panel', () => {
  it('an STU GRD LIST result carries a student key and a record key per row', () => {
    const out = runQuery('LIST STU GRD STU.ID GRD.PD GRD.CN GRD.M1 IF GRD.M1 = F', { includeInactive: false, today: TODAY, data: S, grades: G, att: [] });
    const fails = out.result!.rows.map((r) => ({ key: r.key!, rec: r.rec! }));
    expect(fails).toHaveLength(G.length);
    expect(analyze(fails, S, H).filter((r) => r.flagged)).toHaveLength(3);
  });
  it('comparing with the expected F records spots missing and extra records', () => {
    expect(compareWithExpected(['a', 'b'], ['a', 'b'])).toEqual({ missing: 0, extra: 0 });
    expect(compareWithExpected(['a', 'x'], ['a', 'b', 'c'])).toEqual({ missing: 2, extra: 1 });
  });
});

describe('capstone cases exist in the practice data (checked with plain array code, not the engine)', () => {
  const key = (r: { sc: string; sn: number }) => `${r.sc}-${r.sn}`;
  const fCount = new Map<string, number>();
  for (const g of GRADES) if (g.m1 === 'F') fCount.set(key(g), (fCount.get(key(g)) ?? 0) + 1);
  const rows = HISTORY.map((h) => ({ h, f: fCount.get(key(h)) ?? 0 }));
  it('has a history record for every student, and none for anyone else', () => {
    expect(HISTORY).toHaveLength(STUDENTS.length);
    expect(new Set(HISTORY.map(key))).toEqual(new Set(STUDENTS.map(key)));
    expect(HISTORY.every((h) => h.en >= 0 && h.pr >= 0 && h.pr <= h.en)).toBe(true);
    expect(HISTORY_WINDOW.start < HISTORY_WINDOW.end).toBe(true);
  });
  it('has exactly 90.0%, just under 90%, above 90% with 3 Fs, one F, low attendance and zero enrolled', () => {
    expect(rows.some((r) => r.h.en === 70 && r.h.pr === 63 && r.f === 2)).toBe(true);
    expect(rows.some((r) => r.f === 2 && r.h.en > 0 && r.h.pr * 10 < 9 * r.h.en && (r.h.pr + 1) * 10 >= 9 * r.h.en)).toBe(true);
    expect(rows.some((r) => r.f === 3 && r.h.pr * 10 >= 9 * r.h.en && r.h.en > 0)).toBe(true);
    expect(rows.some((r) => r.f === 1 && r.h.pr === r.h.en && r.h.en > 0)).toBe(true);
    expect(rows.some((r) => r.f === 2 && r.h.en > 0 && r.h.pr * 100 < 80 * r.h.en)).toBe(true);
    expect(rows.some((r) => r.f === 2 && r.h.en === 0)).toBe(true);
  });
  it('flags at least three students on the practice data, and the exercise 8 student with two Fs is still there', () => {
    const flagged = rows.filter((r) => r.h.en > 0 && r.h.pr * 10 >= 9 * r.h.en && r.f >= 2);
    expect(flagged.length).toBeGreaterThanOrEqual(3);
    expect([...fCount.values()].some((n) => n === 2)).toBe(true);
  });
});
