// Regression tests for the QA fixes. Each block uses small hand-written records, and every expected
// value was worked out by hand from those records; the engine never produces its own expected values.

import { describe, expect, it } from 'vitest';
import { runQuery } from '../src/engine/evaluator';
import { CHECK, PRACTICE } from '../src/data/bundles';
import { ahs, grd, stu } from '../src/data/helpers';
import { analyze, capstoneView, expectedFailRecords, failRecordsFromResult } from '../src/engine/analysis';
import { studentKey } from '../src/engine/evaluator';
import type { Bundle, CrsRec, FapRec, FofRec, MstRec, RunOutput, SecRec, TchRec } from '../src/engine/types';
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

// Fix 3: the capstone panel flags only from exactly the M1 = F records in view.
//   Avila: F in periods 1 and 2.            95 of 100 days present.
//   Brook: F in period 1, D in period 2,     95 of 100 days present.
//          C in period 3.
//   Cruz (inactive): F in periods 1 and 2.   95 of 100 days present.
// The M1 = F records of the active students are Avila-1, Avila-2 and Brook-1. Avila (2 Fs, 95%) is the only rightful flag.
const CAP: Bundle = {
  students: [
    stu('100', 1, 70001, 'Avila', 'Ana', '', 'F', 11, '2009-01-01', 'Rob Avila', 0),
    stu('100', 2, 70002, 'Brook', 'Ben', '', 'M', 11, '2009-01-01', 'Sue Brook', 0),
    stu('100', 3, 70003, 'Cruz', 'Cam', '', 'M', 11, '2009-01-01', 'Lia Cruz', 0, 'I'),
  ],
  grades: [
    grd('100', 1, 1, '1130', 1, 23, 'F', 'D'),
    grd('100', 1, 2, '2230', 1, 33, 'F', 'C'),
    grd('100', 2, 1, '1130', 1, 23, 'F', 'C'),
    grd('100', 2, 2, '2230', 1, 33, 'D', 'C'),
    grd('100', 2, 3, '3320', 1, 42, 'C', 'B'),
    grd('100', 3, 1, '1130', 1, 23, 'F', 'F'),
    grd('100', 3, 2, '2230', 1, 33, 'F', 'F'),
  ],
  att: [],
};
const CAP_HISTORY = [ahs('100', 1, 100, 95), ahs('100', 2, 100, 95), ahs('100', 3, 100, 95)];
const activeKeys = new Set([studentKey({ sc: '100', sn: 1 }), studentKey({ sc: '100', sn: 2 })]);
const panelFor = (q: string) => {
  const o = run(q, CAP);
  expect(o.ok).toBe(true);
  return capstoneView(failRecordsFromResult(o.result!), expectedFailRecords(CAP.grades, activeKeys), CAP.students, CAP_HISTORY);
};
const flagged = (rows: { name: string; flagged: boolean }[] | null) => (rows ?? []).filter((r) => r.flagged).map((r) => r.name);

describe('fix 3: the capstone panel never flags from a result that is not the F records', () => {
  it('the step 1 result (exactly the M1 = F records in view) is valid and flags only Avila', () => {
    const v = panelFor('LIST STU GRD STU.ID STU.LN GRD.PD GRD.M1 IF GRD.M1 = F');
    expect(v.valid).toBe(true);
    expect(v.check).toEqual({ missing: 0, extra: 0 });
    expect(v.rows!.map((r) => [r.name, r.fCount, r.flagged])).toEqual([
      ['Avila, Ana', 2, true],
      ['Brook, Ben', 1, false],
    ]);
  });
  it('a result that adds D marks flags nobody, although counting its rows would have flagged Brook', () => {
    const q = 'LIST STU GRD STU.ID GRD.M1 IF GRD.M1 = F OR GRD.M1 = D';
    // What the panel used to do: count every row, so Brook's F and D made two "F records".
    expect(flagged(analyze(failRecordsFromResult(run(q, CAP).result!), CAP.students, CAP_HISTORY))).toEqual(['Avila, Ana', 'Brook, Ben']);
    const v = panelFor(q);
    expect(v.valid).toBe(false);
    expect(v.check).toEqual({ missing: 0, extra: 1 });
    expect(v.rows).toBeNull();
  });
  it('a result with no condition, or only D marks, flags nobody', () => {
    const all = panelFor('LIST STU GRD STU.ID GRD.M1');
    expect([all.valid, all.check, all.rows]).toEqual([false, { missing: 0, extra: 2 }, null]);
    const d = panelFor('LIST STU GRD STU.ID GRD.M1 IF GRD.M1 : D');
    expect([d.valid, d.check, d.rows]).toEqual([false, { missing: 3, extra: 1 }, null]);
  });
  it('a result that leaves out some F records flags nobody', () => {
    const v = panelFor('LIST STU GRD STU.ID GRD.M1 IF GRD.M1 = F AND GRD.PD = 1');
    expect([v.valid, v.check, v.rows]).toEqual([false, { missing: 1, extra: 0 }, null]);
  });
  it('the expected records follow the students in view: inactive students and KEEP/SKIP filters change them', () => {
    expect(expectedFailRecords(CAP.grades, activeKeys)).toHaveLength(3);
    expect(expectedFailRecords(CAP.grades, new Set([studentKey({ sc: '100', sn: 1 })]))).toHaveLength(2);
    const allThree = new Set([...activeKeys, studentKey({ sc: '100', sn: 3 })]);
    expect(expectedFailRecords(CAP.grades, allThree)).toHaveLength(5);
    // With Include Inactive ticked, the inactive student's two Fs belong in the step 1 result and Cruz is flagged too.
    const o = runQuery('LIST STU GRD STU.ID GRD.M1 IF GRD.M1 = F', { includeInactive: true, today: TODAY, data: CAP.students, grades: CAP.grades, att: [] });
    const v = capstoneView(failRecordsFromResult(o.result!), expectedFailRecords(CAP.grades, allThree), CAP.students, CAP_HISTORY);
    expect(v.valid).toBe(true);
    expect(flagged(v.rows)).toEqual(['Avila, Ana', 'Cruz, Cam']);
  });
  it('an empty result is valid when there are no F records in view', () => {
    const v = capstoneView([], [], CAP.students, CAP_HISTORY);
    expect([v.valid, v.rows]).toEqual([true, []]);
  });
});

// Fix 4: a 504 accommodation belongs to one plan, not to the student.
//   Avila: plan 1 ended 06/07/2024 with accommodation 04; plan 2 is active with 01 and 02.
//   Brook: one active plan with 03.
const fof = (sn: number, plan: number, sd: string, ed: string): FofRec => ({ sc: '100', sn, plan, mt: 'A', sd, ed, md: sd, rd: '2027-01-01' });
const fap = (sn: number, plan: number, cd: string): FapRec => ({ sc: '100', sn, plan, cd, ac: `Accommodation ${cd}` });
const PLANS: Bundle = {
  students: [
    stu('100', 1, 80001, 'Avila', 'Ana', '', 'F', 11, '2009-01-01', 'Rob Avila', 0),
    stu('100', 2, 80002, 'Brook', 'Ben', '', 'M', 11, '2009-01-01', 'Sue Brook', 0),
  ],
  grades: [],
  att: [],
  fof: [fof(1, 1, '2023-09-12', '2024-06-07'), fof(1, 2, '2025-09-15', ''), fof(2, 1, '2025-10-01', '')],
  fap: [fap(1, 1, '04'), fap(1, 2, '01'), fap(1, 2, '02'), fap(2, 1, '03')],
};

describe('fix 4: 504 accommodations belong to one plan', () => {
  it('STU FOF FAP pairs each plan with its own accommodations only', () => {
    // Before the fix each of Avila's two plans got all three of her accommodations: six rows for her, not three.
    expect(cells(run('LIST STU FOF FAP STU.LN FOF.SD FAP.CD', PLANS))).toEqual([
      ['Avila', '09/12/2023', '04'],
      ['Avila', '09/15/2025', '01'],
      ['Avila', '09/15/2025', '02'],
      ['Brook', '10/01/2025', '03'],
    ]);
  });
  it('the accommodations of active plans leave out what belonged to an ended plan', () => {
    // Before the fix, accommodation 04 from Avila's ended plan was listed under her active plan.
    expect(cells(run('LIST STU FOF FAP STU.LN FAP.CD IF FOF.ED = NULL', PLANS))).toEqual([
      ['Avila', '01'],
      ['Avila', '02'],
      ['Brook', '03'],
    ]);
    expect(cells(run('LIST STU FOF FAP STU.LN FAP.CD IF FOF.ED # NULL', PLANS))).toEqual([['Avila', '04']]);
  });
  it('the practice and check data each have a student with an ended plan and an active plan, and every accommodation has exactly one plan', () => {
    for (const b of [PRACTICE, CHECK]) {
      const two = b.fof!.filter((f) => f.ed === '' && b.fof!.some((x) => x.sc === f.sc && x.sn === f.sn && x.plan !== f.plan && x.ed !== ''));
      expect(two.length).toBeGreaterThan(0);
      for (const a of b.fap!) expect(b.fof!.filter((f) => f.sc === a.sc && f.sn === a.sn && f.plan === a.plan)).toHaveLength(1);
    }
  });
});
