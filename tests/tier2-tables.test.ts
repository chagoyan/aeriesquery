import { describe, expect, it } from 'vitest';
import { bundleOptions, runQuery } from '../src/engine/evaluator';
import { CHECK, PRACTICE } from '../src/data/bundles';
import { LAB_TODAY } from '../src/data/helpers';
import { DISPOSITIONS, FIRST_DAY, GRADING_PERIODS, OTHER_SCHOOL, SUSPENSION } from '../src/engine/schema';
import type { Bundle, RunOutput } from '../src/engine/types';
import { EXERCISES } from '../src/exercises/exercises';
import type { Step } from '../src/exercises/exercises';
import { checkStep } from '../src/exercises/checker';

// The Tier II tables (ADS, DSP, LAC, PGMS), the ten grading-period mark fields, and exercises 17 to 19.

function run(q: string, b: Bundle = PRACTICE, includeInactive = false): RunOutput {
  return runQuery(q, bundleOptions(b, includeInactive, LAB_TODAY));
}
const rows = (o: RunOutput) => o.result!.rows.map((r) => r.cells);
const err = (q: string) => run(q).diagnostics.find((d) => d.severity === 'error');
const active = (b: Bundle) => b.students.filter((s) => s.tg.trim() === '');
const real = (s: Step, q: string, inactive = false) => checkStep(s, q, inactive, [PRACTICE, CHECK], LAB_TODAY);
function bySolution(prefix: string): Step {
  const s = EXERCISES.flatMap((e) => e.steps).find((x) => x.solution.startsWith(prefix));
  if (!s) throw new Error(`no step starts with ${prefix}`);
  return s;
}

describe('GRD has ten mark fields, one per grading period', () => {
  it('M1 to M10 are headed Mark1 to Mark10, and M4 to M10 are blank on the lab\'s today', () => {
    const o = run('LIST STU GRD GRD.M1 GRD.M2 GRD.M3 GRD.M4 GRD.M5 GRD.M6 GRD.M7 GRD.M8 GRD.M9 GRD.M10');
    expect(o.ok).toBe(true);
    expect(o.result!.columns.map((c) => c.heading)).toEqual(GRADING_PERIODS.map((_, i) => `Mark${i + 1}`));
    expect(rows(o).every((r) => r.slice(3).every((c) => c === ''))).toBe(true);
    expect(rows(o).some((r) => r[2] !== '')).toBe(true);
    expect(err('LIST STU GRD GRD.M11')?.message).toMatch(/not a field code in GRD|GRD\.M11/);
  });
  it('the grading periods are named as in Aeries and only the first three have posted', () => {
    expect(GRADING_PERIODS.map((p) => p.name)).toEqual(['1st Prg', '1st Qtr', '2nd Prg', '2nd Qtr', '1st Sem', '3rd Prg', '3rd Qtr', '4th Prg', '4th Qtr', '2nd Sem']);
    expect(GRADING_PERIODS.filter((p) => p.posted).map((p) => p.field)).toEqual(['M1', 'M2', 'M3']);
  });
  it('a spring class has blank marks; IF MST.SM # S leaves only fall and year-long classes', () => {
    const all = run('LIST STU GRD MST STU.ID MST.SM GRD.M3');
    const spring = rows(all).filter((r) => r[1] === 'S');
    expect(spring.length).toBeGreaterThan(0);
    expect(spring.every((r) => r[2] === '')).toBe(true);
    const now = run('LIST STU GRD MST STU.ID MST.SM GRD.M3 IF MST.SM # S');
    expect(rows(now).length).toBe(rows(all).length - spring.length);
    expect(rows(now).every((r) => r[2] !== '')).toBe(true);
  });
  it('GRD.M3 : F matches F and F-, and nothing else', () => {
    const o = run('LIST STU GRD STU.ID GRD.M3 IF GRD.M3 : F');
    expect(new Set(rows(o).map((r) => r[1]))).toEqual(new Set(['F', 'F-']));
    expect(rows(run('LIST STU GRD STU.ID GRD.M3 IF GRD.M3 = F')).length).toBeLessThan(rows(o).length);
  });
});

describe('ADS and DSP: discipline incidents and dispositions', () => {
  it('ADS follows STU or IDN with the same rows, one row per incident', () => {
    for (const b of [PRACTICE, CHECK]) expect(rows(run('LIST STU IDN ADS STU.ID ADS.SQ ADS.DT', b))).toEqual(rows(run('LIST STU ADS STU.ID ADS.SQ ADS.DT', b)));
    const o = run('LIST STU ADS STU.ID ADS.DT');
    expect(o.result!.join?.noun).toBe('incident');
    expect(o.result!.rows.length).toBe(PRACTICE.ads!.filter((a) => active(PRACTICE).some((s) => s.sc === a.sc && s.sn === a.sn)).length);
  });
  it('DSP follows ADS only, and each disposition belongs to its own incident', () => {
    expect(run('LIST STU DSP STU.ID DSP.DS').result?.rows.length ?? 0).toBe(0);
    expect(run('LIST STU DSP STU.ID DSP.DS').diagnostics.some((d) => /DSP/.test(d.message))).toBe(true);
    const o = run('LIST STU ADS DSP STU.ID ADS.SQ DSP.SQ DSP.SQ1 DSP.DS');
    expect(o.result!.join?.noun).toBe('disposition');
    expect(rows(o).every((r) => r[1] === r[2])).toBe(true);
    expect(o.result!.columns.slice(1).map((c) => c.heading)).toEqual(['Seq', 'Seq1', 'Seq2', 'Disposition']);
  });
  it('every incident has a disposition, every code is a CHS code, and SuspTag is blank', () => {
    for (const b of [PRACTICE, CHECK]) {
      for (const a of b.ads!) {
        const mine = b.dsp!.filter((d) => d.sc === a.sc && d.sn === a.sn && d.sq === a.sq);
        expect(mine.length, `${a.sn}-${a.sq}`).toBeGreaterThan(0);
      }
      expect(b.dsp!.every((d) => d.ds in DISPOSITIONS && d.st === '')).toBe(true);
      expect(Object.values(DISPOSITIONS).every((v) => v !== '')).toBe(true);
    }
  });
  it('in both data sets an extended suspension this year at CHS has two SUS dispositions', () => {
    for (const b of [PRACTICE, CHECK]) {
      const twice = b.ads!.filter(
        (a) => a.dt >= FIRST_DAY && a.scl === '80' && b.dsp!.filter((d) => d.sc === a.sc && d.sn === a.sn && d.sq === a.sq && d.ds === SUSPENSION).length === 2,
      );
      expect(twice.length).toBeGreaterThan(0);
    }
  });
  it('the date and school conditions each change the count, and > misses the first day', () => {
    const count = (cond: string) => rows(run(`TOTAL STU ADS IF ${cond}`))[0]?.[0];
    const right = count(`ADS.DT >= 08/13/2026 AND ADS.SCL = 80`);
    expect(count('ADS.SCL = 80')).not.toBe(right);
    expect(count('ADS.DT >= 08/13/2026')).not.toBe(right);
    expect(count('ADS.DT > 08/13/2026 AND ADS.SCL = 80')).not.toBe(right);
    expect(PRACTICE.ads!.some((a) => a.dt === FIRST_DAY)).toBe(true);
    expect(PRACTICE.ads!.some((a) => a.scl === OTHER_SCHOOL && a.dt >= FIRST_DAY)).toBe(true);
  });
  it('ADS.CD? and DSP.DS? show the code descriptions', () => {
    expect(rows(run('LIST STU ADS ADS.CD ADS.CD? IF ADS.CD = 02'))[0][1]).toBe('Fighting');
    expect(rows(run('LIST STU ADS DSP DSP.DS DSP.DS? IF DSP.DS = SUS'))[0][1]).toBe('Suspension');
    expect(rows(run('LIST STU ADS DSP DSP.DS DSP.DS? IF DSP.DS = SS'))[0][1]).toBe('Saturday School');
    expect(rows(run('LIST STU ADS DSP DSP.DS DSP.DS? IF DSP.DS = WARN'))[0][1]).toBe('Warning');
    expect(rows(run('LIST STU ADS DSP DSP.DS IF DSP.ST # " "')).length).toBe(0);
  });
  it('the ADS disposition fields are real Aeries fields that the lab does not simulate', () => {
    expect(err('LIST STU ADS ADS.ST')?.message).toBe('ADS.ST is an Aeries field that this lab does not simulate');
    expect(err('LIST STU PGMS PGMS.P5')?.message).toBe('PGMS.P5 is an Aeries field that this lab does not simulate');
  });
});

describe('LAC and PGMS', () => {
  it('a four-letter table code works in the path, the fields, after IF and after BY', () => {
    const o = run('LIST STU PGMS STU.ID PGMS.P1 PGMS.P6 BY PGMS.P6 IF PGMS.P6 = Y OR PGMS.P1 = Y');
    expect(o.ok).toBe(true);
    expect(o.result!.rows.length).toBeGreaterThan(0);
    expect(rows(run('TOTAL STU PGMS PGMS.P6 BY PGMS.P6')).length).toBeGreaterThan(1);
    expect(rows(run('LIST STU IDN PGMS STU.ID PGMS.P6'))).toEqual(rows(run('LIST STU PGMS STU.ID PGMS.P6')));
  });
  it('text that only looks like a four-letter table is still text', () => {
    const o = run('LIST STU CON STU.ID CON.EM IF CON.EM : MAIL.COM');
    expect(o.ok).toBe(true);
  });
  it('PGMS.P1 is Y exactly for the students with an active 504 plan in FOF', () => {
    for (const b of [PRACTICE, CHECK]) {
      const p1 = new Set(rows(run('LIST STU PGMS STU.ID IF PGMS.P1 = Y', b)).map((r) => r[0]));
      const fof = new Set(rows(run('LIST STU FOF STU.ID IF FOF.SD # NULL AND FOF.ED = NULL', b)).map((r) => r[0]));
      expect(p1).toEqual(fof);
    }
  });
  it('some PGMS records have every program blank, so a record alone is not a Y', () => {
    expect(PRACTICE.pgms!.some((p) => p.p1 === '' && p.p6 === '')).toBe(true);
  });
  it('long-term English learners are English learners (LF = 3), and only assessed students have a LAC record', () => {
    for (const b of [PRACTICE, CHECK]) {
      for (const l of b.lac!) {
        const s = b.students.find((x) => x.sc === l.sc && x.sn === l.sn)!;
        expect(['2', '3', '4']).toContain(s.lf);
        if (l.lt === 'Y') expect(s.lf).toBe('3');
      }
      expect(b.students.every((s) => ['1', '2', '3', '4'].includes(s.lf))).toBe(true);
    }
    expect(PRACTICE.lac!.some((l) => l.lt === 'Y')).toBe(true);
    expect(rows(run('LIST STU LF? IF LF = 1'))[0][0]).toBe('English Only (EO)');
  });
});

describe('exercises 17 to 19 reject the plausible wrong answers', () => {
  it('17: the fall schedule needs IF MST.SM # S, and the saved export needs every mark field', () => {
    const s = bySolution('LIST STU GRD MST CRS TCH STU.ID GRD.PD CRS.CO TCH.TE TCH.EM MST.SM GRD.M3 IF MST.SM # S');
    expect(real(s, 'LIST STU GRD MST CRS TCH STU.ID GRD.PD CRS.CO TCH.TE TCH.EM MST.SM GRD.M3').pass).toBe(false);
    expect(real(s, 'LIST STU GRD MST CRS TCH STU.ID GRD.PD CRS.CO TCH.TE TCH.EM MST.SM GRD.M3 IF MST.SM = Y').pass).toBe(false);
    expect(real(s, 'LIST STU GRD CRS TCH MST STU.ID GRD.PD CRS.CO TCH.TE TCH.EM MST.SM GRD.M3 IF MST.SM # S').pass).toBe(true);
    const all = bySolution('LIST STU GRD MST CRS TCH STU.ID GRD.PD CRS.CO TCH.TE TCH.EM MST.SM GRD.M1 GRD.M2');
    expect(real(all, 'LIST STU GRD MST CRS TCH STU.ID GRD.PD CRS.CO TCH.TE TCH.EM MST.SM GRD.M3').message).toMatch(/missing columns: GRD\.M1, GRD\.M2, GRD\.M4/);
  });
  it('17: TCH before MST is each student\'s own teacher, not the class teacher, and fails', () => {
    const s = bySolution('LIST STU GRD MST CRS TCH STU.ID GRD.PD CRS.CO TCH.TE TCH.EM MST.SM GRD.M3');
    expect(real(s, 'LIST STU TCH GRD MST CRS STU.ID GRD.PD CRS.CO TCH.TE TCH.EM MST.SM GRD.M3').pass).toBe(false);
  });
  it('18: = F misses F-, and each ADS condition matters', () => {
    const fs = bySolution('TOTAL STU GRD STU.ID BY STU.ID IF GRD.M3 : F');
    expect(real(fs, 'TOTAL STU GRD STU.ID BY STU.ID IF GRD.M3 = F').pass).toBe(false);
    expect(real(fs, 'TOTAL STU GRD STU.ID BY STU.ID IF GRD.M3 = F OR GRD.M3 = F-').pass).toBe(true);
    expect(real(fs, 'TOTAL STU GRD STU.ID BY STU.ID IF GRD.M1 : F').pass).toBe(false);
    const dis = bySolution('TOTAL STU ADS STU.ID BY STU.ID IF ADS.DT >= 08/13/2026 AND ADS.SCL = 80');
    expect(real(dis, 'TOTAL STU ADS STU.ID BY STU.ID IF ADS.DT >= 08/13/2026').pass).toBe(false);
    expect(real(dis, 'TOTAL STU ADS STU.ID BY STU.ID IF ADS.SCL = 80').pass).toBe(false);
    expect(real(dis, 'TOTAL STU ADS STU.ID BY STU.ID IF ADS.DT > 08/13/2026 AND ADS.SCL = 80').pass).toBe(false);
    expect(real(dis, 'TOTAL STU ADS DSP STU.ID BY STU.ID IF ADS.DT >= 08/13/2026 AND ADS.SCL = 80').pass).toBe(false);
    const sus = bySolution('TOTAL STU ADS DSP STU.ID BY STU.ID');
    expect(real(sus, 'TOTAL STU ADS DSP STU.ID BY STU.ID IF ADS.DT >= 08/13/2026 AND ADS.SCL = 80').pass).toBe(false);
    expect(real(sus, 'TOTAL STU ADS DSP STU.ID BY STU.ID IF ADS.SCL = 80 AND DSP.DS = SUS').pass).toBe(false);
    expect(real(sus, 'TOTAL STU ADS DSP STU.ID BY STU.ID IF ADS.DT >= 08/13/2026 AND DSP.DS = SUS').pass).toBe(false);
    expect(real(sus, 'TOTAL STU ADS DSP STU.ID BY STU.ID IF ADS.DT >= 08/13/2026 AND ADS.SCL = 80 AND DSP.ST = Y').pass).toBe(false);
    expect(real(sus, 'TOTAL STU ADS DSP STU.ID BY STU.ID IF ADS.DT >= 08/13/2026 AND ADS.SCL = 80 AND DSP.DS : S').pass).toBe(false);
    expect(real(sus, 'TOTAL STU ADS DSP STU.ID BY STU.ID IF ADS.DT >= 08/13/2026 AND ADS.SCL = 80 AND DSP.DS : SUS').pass).toBe(true);
  });
  it('18: one row per suspension incident needs ADS.SQ, and an extended suspension counts 2 there', () => {
    const inc = bySolution('TOTAL STU ADS DSP STU.ID ADS.SQ BY');
    const step3 = 'TOTAL STU ADS DSP STU.ID BY STU.ID IF ADS.DT >= 08/13/2026 AND ADS.SCL = 80 AND DSP.DS = SUS';
    expect(real(inc, step3).message).toMatch(/missing a column: ADS\.SQ/);
    expect(real(inc, 'TOTAL STU ADS DSP STU.ID ADS.SQ BY STU.ID ADS.SQ IF ADS.DT >= 08/13/2026 AND ADS.SCL = 80').pass).toBe(false);
    const byInc = rows(run(inc.solution));
    expect(byInc.some((r) => r[0] === '2')).toBe(true);
    // Counting each student's rows gives fewer events than adding up SUS dispositions.
    const dispositions = rows(run(step3)).reduce((n, r) => n + Number(r[0]), 0);
    expect(byInc.length).toBeLessThan(dispositions);
  });
  it('19: a PGMS or LAC record alone is not a Y', () => {
    expect(real(bySolution('LIST STU PGMS STU.ID PGMS.P6'), 'LIST STU PGMS STU.ID PGMS.P6').pass).toBe(false);
    expect(real(bySolution('LIST STU PGMS STU.ID PGMS.P1'), 'LIST STU PGMS STU.ID PGMS.P1').pass).toBe(false);
    expect(real(bySolution('LIST STU LAC STU.ID LAC.LT'), 'LIST STU LAC STU.ID LAC.LT').pass).toBe(false);
    expect(real(bySolution('LIST STU ID LF IF LF = 3'), 'LIST STU ID LF IF LF = 4').pass).toBe(false);
  });
});
