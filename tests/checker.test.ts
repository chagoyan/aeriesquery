import { describe, expect, it } from 'vitest';
import { checkStep } from '../src/exercises/checker';
import { EXERCISES, exerciseDone, exerciseLocked, stepKey } from '../src/exercises/exercises';
import type { Step } from '../src/exercises/exercises';
import { CHECK, PRACTICE } from '../src/data/bundles';
import { LAB_TODAY } from '../src/data/helpers';
import { BUNDLE_A, BUNDLE_B, TODAY } from './fixtures';

const both = [BUNDLE_A, BUNDLE_B];
function step(exId: number, i = 0): Step {
  return EXERCISES.find((e) => e.id === exId)!.steps[i];
}
const check = (s: Step, q: string, inactive = false, data = both) => checkStep(s, q, inactive, data, TODAY);

describe('every exercise step accepts its own example solution', () => {
  for (const ex of EXERCISES.filter((e) => e.steps.length > 0)) {
    ex.steps.filter((s) => !s.noQuery).forEach((s, i) => {
      it(`exercise ${ex.id} step ${i + 1} on fixtures`, () => {
        expect(check(s, s.solution, s.includeInactive === true)).toEqual({ pass: true, message: 'Correct.' });
      });
      it(`exercise ${ex.id} step ${i + 1} on the real practice and check data`, () => {
        const r = checkStep(s, s.solution, s.includeInactive === true, [PRACTICE, CHECK], LAB_TODAY);
        expect(r.pass).toBe(true);
      });
    });
  }
});

describe('equivalent queries pass', () => {
  it('column order and letter case do not matter where order is not required', () => {
    expect(check(step(2), 'list stu gr id fn ln by gr fn ln').pass).toBe(true);
    expect(check(step(3), 'LIST STU ID LN FN GR IF GR >= 12').pass).toBe(true);
    expect(check(step(3), 'LIST STU ID LN FN GR IF GR # 9 AND GR # 10 AND GR # 11').pass).toBe(true);
    expect(check(step(3, 1), 'LIST STU ID LN FN GR IF GR = 12 OR GR = 10').pass).toBe(true);
    expect(check(step(4), 'LIST STU ID LN FN IF LN : son').pass).toBe(true);
    expect(check(step(5), 'LIST STU ID LN FN CU IF CU < 1').pass).toBe(true);
    expect(check(step(7), 'LIST STU ID LN FN BY LN').pass).toBe(true);
  });
});

describe('near-misses fail', () => {
  it('rejects wrong conditions', () => {
    expect(check(step(3), 'LIST STU ID LN FN GR IF GR = 11').pass).toBe(false);
    expect(check(step(3), 'LIST STU ID LN FN GR IF GR > 10').pass).toBe(false);
    expect(check(step(3, 1), 'LIST STU ID LN FN GR IF GR = 10 AND GR = 12').pass).toBe(false);
    expect(check(step(3, 1), 'LIST STU ID LN FN GR IF GR >= 10').pass).toBe(false);
    expect(check(step(4, 1), 'LIST STU ID LN FN PG IF PG # LN').pass).toBe(false);
  });

  it('rejects missing columns and says which', () => {
    const r = check(step(2), 'LIST STU ID LN BY GR LN FN');
    expect(r.pass).toBe(false);
    expect(r.message).toContain('FN');
    expect(check(step(10), 'LIST STU ID LN FN BD BD.MONTH BD.YEAR IF GR = 12').message).toContain('BD.YEARS');
    expect(check(step(1), 'LIST STU ID LN').pass).toBe(false);
  });

  it('rejects the wrong sort order, and only the query decides the order', () => {
    const r = check(step(2), 'LIST STU ID LN FN GR BY LN FN GR');
    expect(r.pass).toBe(false);
    expect(r.message).toContain('sort order');
    // No BY at all: the grid header click cannot rescue it, because the checker never sees the grid.
    expect(check(step(2), 'LIST STU ID LN FN GR').pass).toBe(false);
    expect(check(step(6, 1), 'TOTAL STU GR CU BY GR CU').pass).toBe(false);
  });

  it('wrong TOTAL', () => {
    expect(check(step(6), 'TOTAL STU SX BY SX').pass).toBe(false);
    expect(check(step(6), 'TOTAL STU GR BY GR DESC').pass).toBe(false);
  });

  it('shows the error when a query does not run', () => {
    const r = check(step(3), 'LIST STUU ID LN FN GR');
    expect(r.pass).toBe(false);
    expect(r.message).toContain('Invalid table code');
  });
});

describe('the second data set catches coincidences', () => {
  it('LN : SO matches LN : SON on FIX_A alone, but not once FIX_B (Sosa) is included', () => {
    const s = step(4);
    expect(check(s, 'LIST STU ID LN FN IF LN : SO', false, [BUNDLE_A]).pass).toBe(true);
    const r = check(s, 'LIST STU ID LN FN IF LN : SO', false, both);
    expect(r.pass).toBe(false);
    expect(r.message).toContain('second set');
  });

  it('CU < 11 matches CU = 0 on FIX_A alone, but not once FIX_B (counselors 5 and 7) is included', () => {
    const s = step(5);
    expect(check(s, 'LIST STU ID LN FN CU IF CU < 11', false, [BUNDLE_A]).pass).toBe(true);
    expect(check(s, 'LIST STU ID LN FN CU IF CU < 11', false, both).pass).toBe(false);
  });
});

describe('Include Inactive Students', () => {
  it('step 2 of exercise 5 needs the box ticked', () => {
    const s = step(5, 1);
    const off = check(s, s.solution, false);
    expect(off.pass).toBe(false);
    expect(off.message).toContain('Include Inactive Students');
    expect(check(s, s.solution, true).pass).toBe(true);
  });

  it('step 1 asks for active students only', () => {
    const r = check(step(5), 'LIST STU ID LN FN CU IF CU = 0', true);
    expect(r.pass).toBe(false);
    expect(r.message).toContain('active students only');
  });
});

describe('fix-it exercise', () => {
  it('each broken starter fails with an error until it is fixed', () => {
    for (let i = 0; i < 3; i++) {
      const s = step(7, i);
      const r = check(s, s.starter!);
      expect(r.pass).toBe(false);
      expect(r.message).toContain('Fix the error first');
    }
  });
});

describe('locking', () => {
  it('exercise 10 opens after exercise 7; later-phase exercises stay locked', () => {
    const ex10 = EXERCISES.find((e) => e.id === 10)!;
    const ex7 = EXERCISES.find((e) => e.id === 7)!;
    expect(exerciseLocked(ex10, {})).toBe(true);
    const done: Record<string, boolean> = {};
    ex7.steps.forEach((_, i) => (done[stepKey(7, i)] = true));
    expect(exerciseDone(ex7, done)).toBe(true);
    expect(exerciseLocked(ex10, done)).toBe(false);
    expect(exerciseLocked(EXERCISES.find((e) => e.id === 11)!, done)).toBe(true); // opens after exercise 9
    // Exercise 8 opens after 7; exercise 9 opens after 8.
    const ex8 = EXERCISES.find((e) => e.id === 8)!;
    const ex9 = EXERCISES.find((e) => e.id === 9)!;
    expect(exerciseLocked(ex8, {})).toBe(true);
    expect(exerciseLocked(ex8, done)).toBe(false);
    expect(exerciseLocked(ex9, done)).toBe(true);
    ex8.steps.forEach((_, i) => (done[stepKey(8, i)] = true));
    expect(exerciseLocked(ex9, done)).toBe(false);
  });
});

describe('Phase 4 exercise 11', () => {
  const base = 'LIST STU GRD STU.ID STU.LN STU.FN GRD.PD GRD.CN GRD.M1 IF ';
  it('step 1 accepts the F query and equivalents, and rejects near-misses', () => {
    expect(check(step(11, 0), base + 'GRD.M1 = F').pass).toBe(true);
    expect(check(step(11, 0), base + 'GRD.M1 : F').pass).toBe(true);
    expect(check(step(11, 0), base + 'GRD.M2 = F').pass).toBe(false);
    expect(check(step(11, 0), base + 'GRD.M1 : D').pass).toBe(false);
    expect(check(step(11, 0), 'LIST STU GRD STU.ID STU.LN GRD.M1 IF GRD.M1 = F').pass).toBe(false);
  });
  it('step 2 is answered by its question alone', () => {
    expect(step(11, 1).noQuery).toBe(true);
    expect(step(11, 1).question!.answer).toBe(0);
  });
  it('is locked until exercise 9 is done', () => {
    const ex11 = EXERCISES.find((e) => e.id === 11)!;
    expect(exerciseLocked(ex11, {})).toBe(true);
    const done: Record<string, boolean> = {};
    for (const id of [7, 8, 9]) EXERCISES.find((e) => e.id === id)!.steps.forEach((_, i) => (done[stepKey(id, i)] = true));
    expect(exerciseLocked(ex11, done)).toBe(false);
  });
});

describe('Phase 2 exercises 8 and 9', () => {
  const f = 'LIST STU GRD STU.ID STU.LN STU.FN STU.GR GRD.PD GRD.CN GRD.M1 IF ';
  it('exercise 8 step 1 accepts equivalent queries and rejects near-misses', () => {
    expect(check(step(8, 0), f + 'GRD.M1 = F').pass).toBe(true);
    expect(check(step(8, 0), f + 'GRD.M1 : F').pass).toBe(true); // F is the only mark containing F
    expect(check(step(8, 0), f + 'GRD.M1 : D').pass).toBe(false); // wrong mark
    expect(check(step(8, 0), f + 'GRD.M2 = F').pass).toBe(false); // wrong marking period
    expect(check(step(8, 0), 'LIST STU GRD STU.ID STU.LN GRD.M1 IF GRD.M1 = F').pass).toBe(false); // missing columns
    expect(check(step(8, 0), 'LIST STU GRD ID LN FN GR PD CN M1 IF M1 = F').pass).toBe(false); // unqualified fields do not run
  });
  it('exercise 8 step 2: contains and equals differ, and the A- marks decide it', () => {
    expect(check(step(8, 1), 'LIST STU GRD STU.LN GRD.PD GRD.CN GRD.M1 IF GRD.M1 : A').pass).toBe(true);
    const r = check(step(8, 1), 'LIST STU GRD STU.LN GRD.PD GRD.CN GRD.M1 IF GRD.M1 = A');
    expect(r.pass).toBe(false);
  });
  it('exercise 8 step 3 needs the table order and the qualified fields fixed', () => {
    expect(check(step(8, 2), step(8, 2).starter!).pass).toBe(false);
    expect(check(step(8, 2), 'LIST STU GRD STU.LN GRD.M1 IF GRD.M1 = F').pass).toBe(true);
  });
  it('exercise 9 needs both the code and the date', () => {
    const base = 'LIST STU ATT STU.ID STU.LN STU.FN ATT.DT ATT.AL IF ';
    expect(check(step(9, 0), base + 'ATT.AL = U AND ATT.DT = 11/16/2026').pass).toBe(true);
    expect(check(step(9, 0), base + 'ATT.AL = U').pass).toBe(false);
    expect(check(step(9, 0), base + 'ATT.DT = 11/16/2026').pass).toBe(false);
    expect(check(step(9, 0), base + 'ATT.AL = U AND ATT.DT = 11/17/2026').pass).toBe(false);
  });
  it('exercise 9 step 2: the date range includes both end dates', () => {
    const t = 'TOTAL STU ATT STU.ID STU.LN BY STU.ID STU.LN IF ATT.AL = U AND ';
    expect(check(step(9, 1), t + 'ATT.DT >= 11/09/2026 AND ATT.DT <= 11/20/2026').pass).toBe(true);
    expect(check(step(9, 1), t + 'ATT.DT > 11/16/2026').pass).toBe(false);
    expect(check(step(9, 1), t + 'ATT.DT >= 11/09/2026 AND ATT.DT < 11/20/2026').pass).toBe(false); // drops 11/20 in FIX_A
  });
});

// Audit 12/11/2026: wrong answers that used to pass on the real data, and clearer messages.
describe('audit: the real data tells wrong answers apart', () => {
  const real = (s: Step, q: string, inactive = false) => checkStep(s, q, inactive, [PRACTICE, CHECK], LAB_TODAY);
  const bySolution = (start: string) => EXERCISES.flatMap((e) => e.steps).find((s) => s.solution.startsWith(start))!;
  it('exercise 2: leaving FN out of BY changes the order', () => {
    expect(real(step(2), 'LIST STU ID LN FN GR BY GR').pass).toBe(false);
    expect(real(step(2), 'LIST STU ID LN FN GR BY GR LN FN').pass).toBe(false);
  });
  it('exercise 9: > and < instead of >= and <= miss the edge dates', () => {
    const s = bySolution('TOTAL STU ATT STU.ID STU.LN BY STU.ID STU.LN IF ATT.AL = U AND ATT.DT >=');
    expect(real(s, 'TOTAL STU ATT STU.ID STU.LN BY STU.ID STU.LN IF ATT.AL = U AND ATT.DT > 11/09/2026 AND ATT.DT < 11/20/2026').pass).toBe(false);
  });
  it('exercise 10: a December birthday query with Include Inactive ticked is wrong', () => {
    expect(real(bySolution('LIST STU ID LN FN BD IF BD.MONTH = 12'), 'LIST STU ID LN FN BD IF BD.MONTH = 12', true).pass).toBe(false);
  });
  it('exercise 15: each half of the active-plan and active-IEP conditions matters', () => {
    expect(real(bySolution('LIST STU FOF STU.NM STU.GR'), 'LIST STU FOF STU.NM STU.GR FOF.SD FOF.RD IF FOF.ED = NULL').pass).toBe(false);
    expect(real(bySolution('LIST STU IDN CSE'), 'LIST STU IDN CSE STU.NM CSE.DI? CSE.ED IF CSE.XD = NULL').pass).toBe(false);
  });
  it('exercise 16: the ELPAC count compares the counts, so leaving out TST.PT = 0 fails', () => {
    const s = bySolution('TOTAL STU TST TST.PL');
    expect(real(s, 'TOTAL STU TST TST.PL BY TST.PL IF TST.ID = ELPAC').pass).toBe(false);
  });
  it('a broken path is named in the message; a TOTAL mismatch talks about counts', () => {
    const broken = real(bySolution('LIST STU SEC MST STU.LN MST.PD IF MST.PD = 2'), 'LIST STU MST SEC STU.LN MST.PD IF MST.PD = 2');
    expect(broken.message).toMatch(/MST does not relate to STU.*Check the order of the tables/);
    expect(real(step(6), 'TOTAL STU GR BY GR IF GR > 9').message).toMatch(/counts your query returns/);
  });
  it('a query error is reported before the Include Inactive reminder', () => {
    const s = EXERCISES.flatMap((e) => e.steps).find((x) => x.includeInactive === true)!;
    expect(real(s, 'LIST STU ID IF', false).message).toMatch(/^Fix the error first/);
  });
});
