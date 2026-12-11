// Regression tests for the QA fixes. Each block uses small hand-written records, and every expected
// value was worked out by hand from those records; the engine never produces its own expected values.

import { describe, expect, it } from 'vitest';
import { runQuery } from '../src/engine/evaluator';
import { CHECK, PRACTICE } from '../src/data/bundles';
import { ahs, grd, LAB_TODAY, stu } from '../src/data/helpers';
import { analyze, capstoneView, expectedFailRecords, failRecordsFromResult, percentText, sourceStatus } from '../src/engine/analysis';
import { HISTORY } from '../src/data/history';
import type { CapstoneSource } from '../src/engine/analysis';
import { studentKey } from '../src/engine/evaluator';
import type { AhsRow, Bundle, CrsRec, FapRec, FofRec, MstRec, RunOutput, SecRec, TchRec } from '../src/engine/types';
import { EXERCISES } from '../src/exercises/exercises';
import { checkStep } from '../src/exercises/checker';
import { insertToken } from '../src/engine/insert';
import { BUNDLE_A, FIX_A_GRD, TODAY } from './fixtures';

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
  { sc: '100', sn: 1, se: 1, cn: '1110' },
  { sc: '200', sn: 1, se: 1, cn: '1110' },
  { sc: '200', sn: 2, se: 2, cn: '1110' },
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
  it('in the practice and check data every teacher reference resolves at its own school', () => {
    for (const b of [PRACTICE, CHECK]) {
      const keys = b.tch!.map((t) => `${t.sc}-${t.tn}`);
      expect(new Set(keys).size).toBe(keys.length);
      const has = (sc: string, tn: number) => b.tch!.some((t) => t.sc === sc && t.tn === tn);
      for (const m of b.mst!) expect(has(m.sc, m.tn), `section ${m.sc}-${m.se} teacher ${m.tn}`).toBe(true);
      for (const g of b.grades) expect(has(g.sc, g.tn), `grade ${g.sc}-${g.sn} teacher ${g.tn}`).toBe(true);
      for (const s of b.students) if (s.cu !== 0) expect(has(s.sc, s.cu), `student ${s.sc}-${s.sn} CU ${s.cu}`).toBe(true);
    }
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

// Fix 5: a table-qualified value after a comparison symbol must be a real field in the query's path.
// Hand-worked from FIX_A in fixtures.ts: 13 active students. The active students whose guardian (PG) contains their own
// last name are the Abbotts (Allan, Beth, and Cal at school 200), Carson, Edwards, Johnson, Nelson, Owens, Robinson and
// Nia Smith. Davidson (Marie Lopez), Garcia (Luis Perez) and Peterson (Cho Kim) do not; Max Smith and Zhang are inactive.
const GRD_A: Bundle = { ...BUNDLE_A, grades: FIX_A_GRD };
const errorOf = (q: string, b: Bundle = BUNDLE_A) => {
  const o = run(q, b);
  expect(o.ok, `${q} should be rejected`).toBe(false);
  return o.diagnostics.find((d) => d.severity === 'error')!;
};

describe('fix 5: an invalid table-qualified value is rejected, not read as text', () => {
  it('an unknown field of a table in the path is an error that suggests quotes for text', () => {
    // Before the fix: = STU.XX returned no data and # STU.XX returned all 13 active students, with no message.
    for (const q of ['LIST STU LN IF LN = STU.XX', 'LIST STU LN IF LN # STU.XX']) {
      const d = errorOf(q);
      expect(d.message).toBe('STU.XX is not a field code in STU');
      expect(d.detail).toContain('put it in quotes: "STU.XX"');
    }
    // Before the fix: # GRD.ZZ returned every grade record of the active students (7 of the 8 in FIX_A_GRD).
    expect(errorOf('LIST STU GRD STU.LN IF GRD.M1 # GRD.ZZ', GRD_A).message).toBe('GRD.ZZ is not a field code in GRD');
  });
  it('a real field of a table outside the path, or of a table the lab does not simulate, is an error', () => {
    expect(errorOf('LIST STU LN IF LN = TCH.TE').message).toBe("TCH.TE: TCH is not in this query's table path (STU)");
    expect(errorOf('LIST STU LN IF LN = ABS.CD').message).toBe('ABS.CD: table ABS is not simulated');
  });
  it('a description (?), a date part or NM cannot be the value of a comparison', () => {
    expect(errorOf('LIST STU GRD STU.LN IF GRD.M1 = GRD.M2?', GRD_A).severity).toBe('error');
    expect(errorOf('LIST STU LN IF BD = STU.BD.YEAR').message).toBe('STU.BD.YEAR cannot be the value in a comparison');
    expect(errorOf('LIST STU LN IF LN = STU.NM').message).toBe('STU.NM cannot be the value in a comparison');
  });
  it('a valid table-qualified value still compares two fields', () => {
    const o = run('LIST STU LN FN IF PG : STU.LN', BUNDLE_A);
    expect(cells(o).map((r) => r.join(' ')).sort()).toEqual(
      ['Abbott Allan', 'Abbott Beth', 'Abbott Cal', 'Carson Dana', 'Edwards Fay', 'Johnson Gus', 'Nelson Ian', 'Owens Jo', 'Robinson Lou', 'Smith Nia'].sort(),
    );
    expect(o.diagnostics.some((d) => d.message === 'STU.LN is treated as a field code, not as text')).toBe(true);
  });
  it('quoted text, and dotted words that do not start with a table code, are still text', () => {
    expect(cells(run('LIST STU LN IF LN = "STU.XX"', BUNDLE_A))).toEqual([]);
    expect(cells(run('LIST STU LN IF PG # XYZ.AB', BUNDLE_A))).toHaveLength(13);
    expect(cells(run('LIST STU LN IF PG : AOL.COM', BUNDLE_A))).toEqual([]);
  });
});

// Third review A: + - * / need no spaces inside (( )), as in Aeries' own (( 1.0 * AHS.PR/AHS.EN * 100 )).
//   Avila: 80 enrolled, 72 present, 8 absent.  1.0 * 72 / 80 * 100 = 90.0;   100 * 72 / 80 = 90;  80 - 8 = 72.
//   Brook: 76 enrolled, 65 present, 11 absent. 1.0 * 65 / 76 * 100 = 85.526316 (6 places); 100 * 65 / 76 = 85 (whole); 76 - 11 = 65.
//   Cole:  0 enrolled, left out by IF AHS.EN # 0.
const ahsRow = (sn: number, en: number, pr: number): AhsRow => ({ sc: '100', sn, yr: '2026-2027', scl: '100', en, pr, ab: en - pr, ae: 0, au: en - pr, td: 0, su: 0 });
const ATTEND: Bundle = {
  students: [
    stu('100', 1, 81001, 'Avila', 'Ana', '', 'F', 11, '2009-01-01', 'Rob Avila', 0),
    stu('100', 2, 81002, 'Brook', 'Ben', '', 'M', 11, '2009-01-01', 'Sue Brook', 0),
    stu('100', 3, 81003, 'Cole', 'Cy', '', 'M', 11, '2009-01-01', 'Al Cole', 0),
  ],
  grades: [],
  att: [],
  ahs: [ahsRow(1, 80, 72), ahsRow(2, 76, 65), ahsRow(3, 0, 0)],
};
const firstError = (o: RunOutput) => o.diagnostics.find((d) => d.severity === 'error');

describe('third review A: math operators work with or without spaces', () => {
  it('the official Aeries example (( 1.0 * AHS.PR/AHS.EN * 100 )) runs and gives the decimal percent', () => {
    // Before the fix: "AHS.PR/AHS.EN is not a field code", followed by a list of date functions.
    const o = run('LIST STU AHS STU.LN (( 1.0 * AHS.PR/AHS.EN * 100 )) IF AHS.EN # 0', ATTEND);
    expect(cells(o)).toEqual([
      ['Avila', '90.0'],
      ['Brook', '85.526316'],
    ]);
    expect(o.result!.columns[1].code).toBe('(( 1.0 * AHS.PR / AHS.EN * 100 ))');
  });
  it('no spaces at all inside (( )) gives the same values, including subtraction and parentheses', () => {
    expect(cells(run('LIST STU AHS STU.LN (( 1.0*AHS.PR/AHS.EN*100 )) IF AHS.EN # 0', ATTEND))).toEqual([
      ['Avila', '90.0'],
      ['Brook', '85.526316'],
    ]);
    expect(cells(run('LIST STU AHS STU.LN (( 100*AHS.PR/AHS.EN )) IF AHS.EN # 0', ATTEND))).toEqual([
      ['Avila', '90'],
      ['Brook', '85'],
    ]);
    expect(cells(run('LIST STU AHS STU.LN (( AHS.EN-AHS.AB )) IF AHS.EN # 0', ATTEND))).toEqual([
      ['Avila', '72'],
      ['Brook', '65'],
    ]);
    // 100 * (80 - 8) / 80 = 90 and 100 * (76 - 11) / 76 = 85, whole numbers.
    expect(cells(run('LIST STU AHS STU.LN (( 100*(AHS.EN-AHS.AB)/AHS.EN )) IF AHS.EN # 0', ATTEND))).toEqual([
      ['Avila', '90'],
      ['Brook', '85'],
    ]);
  });
  it('spaced and unspaced math get the same column label', () => {
    const label = (m: string) => run(`LIST STU AHS ${m} IF AHS.EN # 0`, ATTEND).result!.columns[0].code;
    expect(label('(( 100 * AHS.PR / AHS.EN ))')).toBe('(( 100 * AHS.PR / AHS.EN ))');
    expect(label('(( 100*AHS.PR/AHS.EN ))')).toBe('(( 100 * AHS.PR / AHS.EN ))');
    expect(label('(( 100 * ahs.pr/AHS.EN ))')).toBe('(( 100 * AHS.PR / AHS.EN ))');
  });
  it('exercise 14 accepts the unspaced and the official forms', () => {
    const [whole, decimal] = EXERCISES.find((e) => e.id === 14)!.steps;
    const bundles = [PRACTICE, CHECK];
    expect(checkStep(whole, 'LIST STU AHS STU.NM AHS.PR AHS.EN (( 100*AHS.PR/AHS.EN )) IF AHS.EN # 0', false, bundles, LAB_TODAY).pass).toBe(true);
    expect(checkStep(decimal, 'LIST STU AHS STU.NM AHS.PR AHS.EN (( 1.0 * AHS.PR/AHS.EN * 100 )) IF AHS.EN # 0', false, bundles, LAB_TODAY).pass).toBe(true);
    // Writing it without spaces does not make the whole-number step accept the decimal version.
    expect(checkStep(whole, 'LIST STU AHS STU.NM AHS.PR AHS.EN (( 1.0*AHS.PR/AHS.EN*100 )) IF AHS.EN # 0', false, bundles, LAB_TODAY).pass).toBe(false);
  });
  it('(( and )) still need a space, and the suggestion keeps them together', () => {
    // Before the fix the suggestion was ( ( 1.0*AHS.PR/AHS.EN*100 ) ), which is not math.
    const glued = firstError(run('LIST STU AHS STU.LN ((1.0*AHS.PR/AHS.EN*100)) IF AHS.EN # 0', ATTEND))!;
    expect(glued.kind).toBe('missing-space');
    expect(glued.detail).toContain('Try: (( 1.0*AHS.PR/AHS.EN*100 ))');
    expect(glued.token).toBe(4);
    const end = firstError(run('LIST STU AHS STU.LN (( 1.0 * AHS.PR/AHS.EN * 100)) IF AHS.EN # 0', ATTEND))!;
    expect(end.kind).toBe('missing-space');
    expect(end.detail).toContain('Try: 100 ))');
    expect(end.token).toBe(9);
  });
  it('a mistake inside unspaced math is explained, and points at the entry it is in', () => {
    // Tokens: LIST STU AHS (( AHS.PR/*AHS.EN )) -> the entry is token 4.
    const twoOps = firstError(run('LIST STU AHS (( AHS.PR/*AHS.EN ))', ATTEND))!;
    expect(twoOps.message).toBe('A number or a field is missing before "*"');
    expect(twoOps.token).toBe(4);
    expect(firstError(run('LIST STU AHS (( AHS.PR/ ))', ATTEND))!.message).toMatch(/ends too early/);
    const unknown = firstError(run('LIST STU AHS (( AHS.PR/AHS.XX ))', ATTEND))!;
    expect(unknown.message).toBe('AHS.XX is not a field code in AHS');
    expect(unknown.token).toBe(4);
    expect(unknown.detail ?? '').not.toMatch(/date functions/);
  });
  it('conditions still need a space around every entry, also after math', () => {
    expect(firstError(run('LIST STU AHS (( AHS.PR/AHS.EN )) IF AHS.EN#0', ATTEND))!.kind).toBe('missing-space');
    expect(firstError(run('LIST STU LN IF GR=12', ATTEND))!.detail).toContain('Try: GR = 12');
  });
});

// Third review C: the capstone panel says which query its result came from and the settings it ran with,
// and says so when something else has run since or the settings have changed.
describe('third review C: the panel shows the source of its result', () => {
  const step1 = 'LIST STU GRD STU.ID STU.LN   GRD.M1\n IF GRD.M1 = F';
  const kept = new Set(['100\u00011', '100\u00012']);
  const src = (o: Partial<CapstoneSource> = {}): CapstoneSource => ({ query: step1, run: 4, includeInactive: false, filterCount: 0, restrict: null, ...o });
  const same = { run: 4, includeInactive: false, restrict: null };

  it('right after step 1 it shows the query on one line and the settings, with no warnings', () => {
    expect(sourceStatus(src(), 3, same)).toEqual({
      query: 'LIST STU GRD STU.ID STU.LN GRD.M1 IF GRD.M1 = F',
      context: 'Ran with Include Inactive off and no KEEP/SKIP filters: 3 students in view.',
      newer: null,
      settingsChanged: null,
    });
  });
  it('the settings line counts filters and students in the singular and plural', () => {
    expect(sourceStatus(src({ includeInactive: true, filterCount: 1, restrict: kept }), 1, { ...same, includeInactive: true, restrict: kept }).context).toBe(
      'Ran with Include Inactive on and 1 KEEP/SKIP filter: 1 student in view.',
    );
    expect(sourceStatus(src({ filterCount: 2, restrict: kept }), 2, { ...same, restrict: kept }).context).toBe('Ran with Include Inactive off and 2 KEEP/SKIP filters: 2 students in view.');
  });
  it('after any later run, valid or not, it says this is not the latest query', () => {
    const s = sourceStatus(src(), 3, { ...same, run: 5 });
    expect(s.newer).toMatch(/^This is not your latest query\./);
    expect(s.query).toBe('LIST STU GRD STU.ID STU.LN GRD.M1 IF GRD.M1 = F');
    expect(s.settingsChanged).toBeNull();
  });
  it('says which settings changed since the query ran', () => {
    expect(sourceStatus(src(), 3, { ...same, includeInactive: true }).settingsChanged).toMatch(/^Include Inactive has changed since this query ran\./);
    expect(sourceStatus(src(), 3, { ...same, restrict: kept }).settingsChanged).toMatch(/^The KEEP\/SKIP filters have changed since this query ran\./);
    expect(sourceStatus(src({ restrict: kept }), 2, { ...same, includeInactive: true, restrict: null }).settingsChanged).toMatch(
      /^Include Inactive and the KEEP\/SKIP filters have changed since this query ran\./,
    );
  });
  it('filters that leave the same students in view are not a change', () => {
    expect(sourceStatus(src({ restrict: kept }), 2, { ...same, restrict: new Set(['100\u00012', '100\u00011']) }).settingsChanged).toBeNull();
    expect(sourceStatus(src({ restrict: kept }), 2, { ...same, restrict: new Set(['100\u00011']) }).settingsChanged).not.toBeNull();
  });
});

// Third review D: the panel no longer says the lab cannot run AHS math. It says the practice AHS table holds the same
// figures as the panel, so these tests keep that true.
describe('third review D: the panel and an AHS percentage query agree', () => {
  it('every practice student has one AHS row with the panel\u2019s days enrolled and days present', () => {
    const key = (x: { sc: string; sn: number }) => `${x.sc}-${x.sn}`;
    const rows = new Map(PRACTICE.ahs!.map((a) => [key(a), a]));
    expect(HISTORY).toHaveLength(PRACTICE.students.length);
    for (const h of HISTORY) expect([rows.get(key(h))?.en, rows.get(key(h))?.pr]).toEqual([h.en, h.pr]);
  });
  it('for Brandon Carson (80-1001: 65 present of 76) the query gives 85.526316 and the panel 85.5', () => {
    // 1.0 * 65 / 76 * 100 = 85.5263157..., six places 85.526316; the panel rounds 650 / 7.6 to one decimal: 85.5.
    const q = run('LIST STU AHS STU.NM (( 1.0 * AHS.PR/AHS.EN * 100 )) IF AHS.EN # 0 AND STU.SC = "80" AND STU.SN = 1001', PRACTICE);
    expect(cells(q)).toEqual([['Carson, Brandon', '85.526316']]);
    expect(percentText(65, 76)).toBe('85.5');
  });
});

// Beginning Query article (modified 11/19/2026). Its example queries name real tables and fields that the lab does not
// simulate; they must say "not simulated", not look like typos. Its simulated examples must keep running.
describe('Beginning Query examples', () => {
  const errorOf = (q: string) => run(q, PRACTICE).diagnostics.find((d) => d.severity === 'error')!;
  it('every example the lab simulates runs', () => {
    for (const q of [
      'LIST STU',
      'LIST STU SN LN FN SX GR',
      'LIST STU SN LN FN SX GR BY GR',
      'LIST STU SN LN FN SX GR BY GR IF SX = F',
      'TOTAL STU GR BY GR',
      'TOTAL STU CU GR BY CU GR',
      'LIST STU ID FN LN GR IF GR = 12',
      'LIST STU FN LN GR SX IF GR = 12 AND SX = M',
      'LIST STU FN LN GR SX IF GR = 10 OR GR = 12',
      'LIST STU FN LN GR SX IF GR > 10',
      'LIST STU FN LN GR SX IF GR < 11',
      'LIST STU FN LN GR SX IF GR # 10',
      'LIST STU FN LN GR SX IF LN : SON',
      'LIST STU FN LN GR PG IF PG ; LN',
      'LIST STU ID FN LN IF CU = 0',
      'TOTAL STU CU BY CU',
      'LIST STU ID FN LN SX GR BD CU BY BD CU',
    ]) {
      expect(run(q, PRACTICE).ok, q).toBe(true);
    }
  });
  it('a real table from the examples says it is not simulated; a made-up code is still an invalid table code', () => {
    const names: Record<string, string> = { COL: 'Colleges', LOC: 'Location Data (Schools)', LKR: 'Lockers', EMP: 'Employers (Work Permits)', REQ: 'Graduation Requirements', CTL: 'Testing Control Table' };
    for (const [code, name] of Object.entries(names)) {
      const d = errorOf(`LIST ${code} CD NM`);
      expect([d.kind, d.message]).toEqual(['unsupported', `Table ${code} (${name}) is not simulated`]);
    }
    expect(errorOf('LIST STU COL').message).toBe('Table COL (Colleges) is not simulated');
    expect(errorOf('LIST STU LN IF LN = COL.NM').message).toBe('COL.NM: table COL is not simulated');
    const bad = errorOf('LIST XYZ');
    expect([bad.message, bad.wording]).toEqual(['Invalid table code', 'Aeries wording']);
  });
  it('a real field from the examples says it is not simulated, wherever it is used', () => {
    // Before: "RC1 is not a field code in STU", as if it were a typo.
    const rc1 = errorOf('LIST STU ID FN LN GR RC1 BY GR RC1');
    expect([rc1.kind, rc1.message]).toEqual(['unsupported', 'RC1 is an Aeries field that this lab does not simulate']);
    expect(rc1.detail).toBe('RC1 (Race1) appears in the Aeries Beginning Query examples. The Fields panel lists the STU fields this lab has.');
    expect(errorOf('LIST STU ID FN LN RC1 BY RC1').message).toBe('RC1 is an Aeries field that this lab does not simulate');
    expect(errorOf('TOTAL STU RC1 GR BY RC1 GR').message).toBe('RC1 is an Aeries field that this lab does not simulate');
    expect(errorOf('LIST STU ID FN LN IF ETH = " "').message).toBe('ETH is an Aeries field that this lab does not simulate');
    expect(errorOf('LIST STU ID FN LN NS NG NT').message).toBe('NS is an Aeries field that this lab does not simulate');
    expect(errorOf('LIST STU GRD STU.NT GRD.M1').message).toBe('STU.NT is an Aeries field that this lab does not simulate');
    const tt = errorOf('LIST TCH TN ID TE TT EM RM');
    expect([tt.message, tt.detail]).toEqual(['TT is an Aeries field that this lab does not simulate', 'TT (Title) appears in the Aeries Beginning Query examples. The Fields panel lists the TCH fields this lab has.']);
    expect(errorOf('LIST CRS CN CO NA S1 DE LO HI E1').message).toBe('NA is an Aeries field that this lab does not simulate');
    // A code that is not a real field is still treated as a typo.
    expect(errorOf('LIST STU ID XX1').message).toBe('XX1 is not a field code in STU');
  });
  it('TOTAL: a missing BY field and a different order get different messages', () => {
    expect(errorOf('TOTAL STU GR').message).toBe('TOTAL needs a BY that lists every field');
    expect(errorOf('TOTAL STU CU GR BY CU').message).toBe('BY must list the same fields, in the same order');
    const order = errorOf('TOTAL STU CU GR BY GR CU');
    expect(order.message).toBe('BY lists the TOTAL fields in a different order');
    expect(order.detail).toBe('Fields: CU GR. BY: GR CU. This lab requires the same order, as in every Aeries example. Try: BY CU GR');
  });
});

// Audit 12/11/2026: engine fixes.
describe('audit: blank dates, labels, nesting and number values', () => {
  const r = (q: string) => run(q, PRACTICE);
  const rws = (q: string) => r(q).result!.rows.map((x) => x.cells);
  it('a blank date matches no comparison with a date; = NULL and # NULL still find it', () => {
    expect(rws('LIST STU FOF STU.SN FOF.ED IF FOF.ED <= 01/01/2000')).toEqual([]);
    const exited = rws('LIST STU CSE STU.SN CSE.XD IF CSE.XD < 01/01/2027');
    expect(exited.length).toBeGreaterThan(0);
    expect(exited.every((x) => x[1] !== '')).toBe(true);
    expect(rws('LIST STU CSE STU.SN CSE.XD IF CSE.XD # 06/10/2026').every((x) => x[1] !== '')).toBe(true);
    const open = rws('LIST STU FOF STU.SN IF FOF.ED = NULL').length;
    const ended = rws('LIST STU FOF STU.SN IF FOF.ED # NULL').length;
    expect(open + ended).toBe(rws('LIST STU FOF STU.SN').length);
  });
  it('a date part of a blank date shows blank, not "undefined"', () => {
    const rows = rws('LIST STU FOF STU.SN FOF.ED FOF.ED.MONTH FOF.ED.DAY FOF.ED.YEAR FOF.ED.YEARS IF FOF.ED = NULL');
    expect(rows.length).toBeGreaterThan(0);
    for (const x of rows) expect(x.slice(2)).toEqual(['', '', '', '']);
  });
  it('the row label comes from the table that repeats per student, not the first table', () => {
    expect(r('LIST STU IDN CON STU.SN').result!.join).toMatchObject({ noun: 'contact' });
    expect(r('LIST STU TCH GRD STU.SN').result!.join).toMatchObject({ noun: 'grade' });
    expect(r('LIST STU FOF STU.SN').result!.join).toMatchObject({ noun: 'plan' });
    expect(r('LIST STU FLG STU.SN').result!.join).toMatchObject({ noun: 'flag' });
    expect(r('LIST STU IDN STU.SN').result!.join).toMatchObject({ noun: 'student' });
    const both = r('LIST STU GRD SEC STU.SN');
    expect(both.result!.join).toMatchObject({ noun: 'combined' });
    expect(both.diagnostics.some((d) => /GRD and SEC each repeat per student/.test(d.message))).toBe(true);
  });
  it('TCH before MST says it is the student\'s own teacher', () => {
    expect(r('LIST STU SEC TCH MST STU.SN').diagnostics.some((d) => /student.s own teacher/.test(d.message))).toBe(true);
    expect(r('LIST STU SEC MST TCH STU.SN').diagnostics.some((d) => /own teacher/.test(d.message))).toBe(false);
  });
  it('deep nesting gives an error, not a crash', () => {
    const deep = 'LIST STU LN IF ' + '( '.repeat(3000) + 'GR = 12' + ' )'.repeat(3000);
    expect(r(deep).diagnostics.find((d) => d.severity === 'error')!.message).toMatch(/Too many parentheses/);
    const math = 'LIST STU (( ' + '('.repeat(3000) + '1' + ')'.repeat(3000) + ' ))';
    expect(r(math).diagnostics.find((d) => d.severity === 'error')!.message).toMatch(/Too many parentheses/);
  });
  it('number values must be plain numbers, and school codes compare as numbers', () => {
    expect(r('LIST STU SN IF GR = 0x0C').ok).toBe(false);
    expect(r('LIST STU SN IF GR = 1e1').ok).toBe(false);
    expect(rws('LIST STU SN IF SC > 9').length).toBe(rws('LIST STU SN').length);
  });
  it('the unqualified-field message names a table in the path', () => {
    expect(r('LIST MST CRS CN').diagnostics.find((d) => d.severity === 'error')!.message).toBe('CN needs its table in front, like MST.CN');
  });
  it('the ? button adds ? only to a field with a description list', () => {
    expect(insertToken('LIST STU ATT ATT.AL', 19, 'datefn', '?').text).toBe('LIST STU ATT ATT.AL?');
    expect(insertToken('LIST STU LN', 11, 'datefn', '?').hint).toMatch(/LN has no description list/);
    expect(insertToken('LIST STU (( GR ))', 17, 'datefn', '?').hint).toBeDefined();
  });
});

describe('audit: suggested paths are valid', () => {
  it('a table that cannot start a path, or STU later in the path, suggests a path that works', () => {
    const detail = (q: string) => run(q, PRACTICE).diagnostics.find((d) => d.severity === 'error')!.detail!;
    expect(detail('LIST FAP')).toMatch(/Try: LIST STU FOF FAP \.\.\./);
    expect(detail('LIST GRD')).toMatch(/Try: LIST STU GRD \.\.\./);
    expect(detail("LIST MST STU")).toMatch(/Try: LIST STU (SEC|GRD) MST \.\.\./);
  });
});
