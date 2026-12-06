// Regression tests for the QA fixes. Each block uses small hand-written records, and every expected
// value was worked out by hand from those records; the engine never produces its own expected values.

import { describe, expect, it } from 'vitest';
import { runQuery } from '../src/engine/evaluator';
import { CHECK, PRACTICE } from '../src/data/bundles';
import { grd, stu } from '../src/data/helpers';
import type { Bundle, CrsRec, MstRec, RunOutput, SecRec, TchRec } from '../src/engine/types';
import { TODAY } from './fixtures';

function run(q: string, b: Bundle): RunOutput {
  return runQuery(q, { includeInactive: false, today: TODAY, data: b.students, grades: b.grades, att: b.att, sec: b.sec, mst: b.mst, crs: b.crs, tch: b.tch, ahs: b.ahs, cse: b.cse, fof: b.fof, fap: b.fap, con: b.con, tst: b.tst, flg: b.flg });
}
const cells = (o: RunOutput) => {
  expect(o.ok, o.diagnostics.map((d) => d.message).join('; ')).toBe(true);
  return o.result!.rows.map((r) => r.cells);
};

// Fix 1: a teacher is school code plus teacher number.
//   Teacher 21 exists at both schools and is a different person at each.
//   Teacher 22 exists only at school 100, so school 200's teacher 22 points at nobody.
const tch = (sc: string, tn: number, te: string): TchRec => ({ sc, tn, te, tf: 'T', tln: te.slice(4), em: `${te.slice(4).toLowerCase()}@practice.invalid`, id: (sc === '200' ? 9200 : 9000) + tn, rm: '101' });
const crs: CrsRec[] = [{ cn: '1110', co: 'English 9' }];
const mst: MstRec[] = [
  { sc: '100', se: 1, pd: 1, cn: '1110', tn: 21, sm: 'Y', rm: '101' },
  { sc: '200', se: 1, pd: 2, cn: '1110', tn: 21, sm: 'Y', rm: '201' },
  { sc: '200', se: 2, pd: 3, cn: '1110', tn: 22, sm: 'Y', rm: '202' },
];
const sec: SecRec[] = [
  { sc: '100', sn: 1, se: 1 },
  { sc: '200', sn: 1, se: 1 },
  { sc: '200', sn: 2, se: 2 },
];
const TEACHERS: Bundle = {
  //    sc   sn  id     last     first mid sx gr birthdate     guardian     cu
  students: [
    stu('100', 1, 50001, 'Avila', 'Ana', '', 'F', 10, '2010-01-01', 'Rob Avila', 21),
    stu('200', 1, 60001, 'Brook', 'Ben', '', 'M', 11, '2009-01-01', 'Sue Brook', 21),
    stu('200', 2, 60002, 'Cole', 'Cy', '', 'M', 9, '2011-01-01', 'Kim Cole', 22),
  ],
  grades: [grd('100', 1, 1, '1110', 1, 21, 'B', 'B'), grd('200', 1, 2, '1110', 1, 21, 'C', 'C'), grd('200', 2, 3, '1110', 2, 22, 'A', 'A')],
  att: [],
  sec,
  mst,
  crs,
  tch: [tch('100', 21, 'Ms. Hundred'), tch('100', 22, 'Mr. Onlyhundred'), tch('200', 21, 'Ms. Twohundred')],
};

describe('fix 1: teachers are school code plus teacher number', () => {
  it('STU TCH finds the teacher at the student’s own school, and nobody when that school has no such teacher', () => {
    // Before the fix: Brook got Ms. Hundred and Cole got Mr. Onlyhundred.
    expect(cells(run('LIST STU TCH STU.LN TCH.SC TCH.TE', TEACHERS))).toEqual([
      ['Avila', '100', 'Ms. Hundred'],
      ['Brook', '200', 'Ms. Twohundred'],
    ]);
  });
  it('a class teacher is found at the class’s school, through MST and through GRD', () => {
    const want = [
      ['Avila', '1', 'Ms. Hundred'],
      ['Brook', '2', 'Ms. Twohundred'],
    ];
    expect(cells(run('LIST STU SEC MST TCH STU.LN MST.PD TCH.TE', TEACHERS))).toEqual(want);
    expect(cells(run('LIST STU GRD TCH STU.LN GRD.PD TCH.TE', TEACHERS))).toEqual(want);
    expect(cells(run('LIST MST TCH MST.SC MST.SE TCH.TE', TEACHERS))).toEqual([
      ['100', '1', 'Ms. Hundred'],
      ['200', '1', 'Ms. Twohundred'],
    ]);
  });
  it('TCH MST lists only the sections at the teacher’s own school', () => {
    // Before the fix: Ms. Hundred and Ms. Twohundred each got both teacher-21 sections, and Mr. Onlyhundred got 200-2.
    expect(cells(run('LIST TCH MST TCH.SC TCH.TE MST.SC MST.SE', TEACHERS))).toEqual([
      ['100', 'Ms. Hundred', '100', '1'],
      ['200', 'Ms. Twohundred', '200', '1'],
    ]);
  });
  it('TOTAL counts students per teacher without mixing schools', () => {
    expect(cells(run('TOTAL STU TCH TCH.TE BY TCH.TE', TEACHERS))).toEqual([
      ['Ms. Hundred', '1'],
      ['Ms. Twohundred', '1'],
    ]);
  });
  it('the practice and check data give each school its own teachers, and every teacher reference resolves at its own school', () => {
    for (const b of [PRACTICE, CHECK]) {
      const keys = b.tch!.map((t) => `${t.sc}-${t.tn}`);
      expect(new Set(keys).size).toBe(keys.length);
      const has = (sc: string, tn: number) => b.tch!.some((t) => t.sc === sc && t.tn === tn);
      for (const m of b.mst!) expect(has(m.sc, m.tn), `section ${m.sc}-${m.se} teacher ${m.tn}`).toBe(true);
      for (const g of b.grades) expect(has(g.sc, g.tn), `grade ${g.sc}-${g.sn} teacher ${g.tn}`).toBe(true);
      for (const s of b.students) if (s.cu !== 0) expect(has(s.sc, s.cu), `student ${s.sc}-${s.sn} CU ${s.cu}`).toBe(true);
    }
    // The case the key exists for: the same number at both schools, held by different people.
    const t100 = PRACTICE.tch!.find((t) => t.sc === '100' && t.tn === 21)!;
    const t200 = PRACTICE.tch!.find((t) => t.sc === '200' && t.tn === 21)!;
    expect(t100.te).not.toBe(t200.te);
  });
});
