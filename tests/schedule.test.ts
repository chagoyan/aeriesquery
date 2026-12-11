import { describe, expect, it } from 'vitest';
import { runQuery } from '../src/engine/evaluator';
import { CHECK, PRACTICE } from '../src/data/bundles';
import { buildSchedule } from '../src/data/schedule';
import { insertToken } from '../src/engine/insert';
import { nextStep } from '../src/engine/nextStep';
import { LAB_TODAY } from '../src/data/helpers';
import type { Bundle, RunOutput } from '../src/engine/types';
import { EXERCISES } from '../src/exercises/exercises';
import { checkStep } from '../src/exercises/checker';

function run(q: string, b: Bundle = PRACTICE, includeInactive = false): RunOutput {
  return runQuery(q, { includeInactive, today: LAB_TODAY, data: b.students, grades: b.grades, att: b.att, sec: b.sec, mst: b.mst, crs: b.crs, tch: b.tch, ahs: b.ahs, cse: b.cse, fof: b.fof, fap: b.fap, con: b.con, tst: b.tst, flg: b.flg });
}
const rows = (o: RunOutput) => o.result!.rows.map((r) => r.cells);

describe('schedule data', () => {
  it('GRD, SEC and MST agree: every grade record has one section, with the same period, course and teacher', () => {
    for (const b of [PRACTICE, CHECK]) {
      expect(b.sec!.length).toBe(b.grades.length);
      for (const g of b.grades) {
        const m = b.mst!.find((x) => x.sc === g.sc && x.se === g.se)!;
        expect(m, `section ${g.sc}-${g.se}`).toBeTruthy();
        expect([m.pd, m.cn, m.tn]).toEqual([g.pd, g.cn, g.tn]);
        expect(b.sec!.some((s) => s.sc === g.sc && s.sn === g.sn && s.se === g.se)).toBe(true);
      }
    }
  });
  it('section numbers are unique within a school', () => {
    const seen = new Set<string>();
    for (const m of PRACTICE.mst!) {
      const k = `${m.sc}-${m.se}`;
      expect(seen.has(k)).toBe(false);
      seen.add(k);
    }
  });
  it('every section has a course and a teacher', () => {
    for (const m of PRACTICE.mst!) {
      expect(PRACTICE.crs!.some((c) => c.cn === m.cn)).toBe(true);
      expect(PRACTICE.tch!.some((t) => t.sc === m.sc && t.tn === m.tn), `teacher ${m.sc}-${m.tn}`).toBe(true);
    }
  });
  it('terms are Y, F or S only, and the derivation is deterministic', () => {
    expect(new Set(PRACTICE.mst!.map((m) => m.sm))).toEqual(new Set(['Y', 'F', 'S']));
    expect(buildSchedule(CHECK.grades)).toEqual(buildSchedule(CHECK.grades));
  });
  it('teacher emails are invented and use the .invalid domain', () => {
    expect(PRACTICE.tch!.every((t) => t.em.endsWith('@practice.invalid'))).toBe(true);
  });
});

describe('table chains', () => {
  it('STU SEC MST gives one row per class, sorted by student then period', () => {
    const o = run('LIST STU SEC MST STU.LN STU.SN MST.PD MST.CN');
    expect(o.ok).toBe(true);
    expect(o.result!.join).toMatchObject({ tables: ['SEC', 'MST'], noun: 'class' });
    expect(o.result!.rows.length).toBe(PRACTICE.sec!.filter((s) => PRACTICE.students.some((st) => st.sc === s.sc && st.sn === s.sn && st.tg.trim() === '')).length);
    const r = rows(o);
    // Student order follows the default (last name, first name); within a student the periods ascend.
    const firstRows = r.filter((x) => x[0] === r[0][0] && x[1] === r[0][1]);
    expect(firstRows.length).toBeGreaterThan(1);
    expect(firstRows.map((x) => Number(x[2]))).toEqual([...firstRows.map((x) => Number(x[2]))].sort((a, b) => a - b));
    expect(r.slice(0, firstRows.length)).toEqual(firstRows);
  });
  it('the full chain STU SEC MST CRS TCH returns title, teacher and email', () => {
    const o = run('LIST STU SEC MST CRS TCH STU.LN MST.PD CRS.CO TCH.TE TCH.EM IF STU.SN = 1001 AND STU.SC = 80');
    expect(o.ok).toBe(true);
    expect(rows(o)).toEqual([
      ['Carson', '1', 'English 9', 'Ms. Alder', 'alder@practice.invalid'],
      ['Carson', '2', 'Algebra 1', 'Ms. Elm', 'elm@practice.invalid'],
      ['Carson', '3', 'Biology', 'Ms. Ivey', 'ivey@practice.invalid'],
      ['Carson', '4', 'World History', 'Ms. Kerr', 'kerr@practice.invalid'],
      ['Carson', '5', 'Art 1', 'Ms. Pike', 'pike@practice.invalid'],
      ['Carson', '6', 'Intro Computer Science', 'Mr. Quill', 'quill@practice.invalid'],
    ]);
  });
  it('GRD can be followed by CRS and TCH', () => {
    const o = run('LIST STU GRD CRS TCH STU.LN GRD.M1 CRS.CO TCH.TE IF STU.SN = 1001 AND STU.SC = 80 AND GRD.PD = 2');
    expect(rows(o)).toEqual([['Carson', 'C+', 'Algebra 1', 'Ms. Elm']]);
    expect(o.result!.join).toMatchObject({ noun: 'grade' });
  });
  it('a broken chain runs, returns no data, and explains why', () => {
    const o = run('LIST STU MST SEC STU.LN MST.PD');
    expect(o.ok).toBe(true);
    expect(o.result!.rows).toEqual([]);
    expect(o.diagnostics.map((d) => d.kind)).toEqual(expect.arrayContaining(['info', 'empty']));
    expect(o.diagnostics.find((d) => d.kind === 'info')!.message).toMatch(/MST does not relate to STU/);
    expect(o.diagnostics.find((d) => d.kind === 'empty')!.message).toBe('Your query does not return any data!');
  });
  it('TCH links to the nearest earlier table it relates to: MST gives the class teacher, STU the student\'s teacher', () => {
    const viaStu = run('LIST STU SEC TCH STU.CU TCH.TN');
    expect(viaStu.result!.rows.length).toBeGreaterThan(0);
    expect(viaStu.result!.rows.every((r) => r.cells[0] === r.cells[1])).toBe(true);
    const viaMst = run('LIST STU SEC MST TCH MST.TN TCH.TN');
    expect(viaMst.result!.rows.length).toBeGreaterThan(0);
    expect(viaMst.result!.rows.every((r) => r.cells[0] === r.cells[1])).toBe(true);
    const viaCrs = run('LIST STU SEC MST CRS TCH MST.TN TCH.TN');
    expect(viaCrs.result!.rows.every((r) => r.cells[0] === r.cells[1])).toBe(true);
  });
  it('a table that relates to nothing before it still breaks the chain', () => {
    const o = run('LIST STU SEC FAP STU.LN FAP.CD');
    expect(o.result!.rows.length).toBe(0);
    expect(o.diagnostics.find((d) => d.kind === 'info')!.message).toMatch(/FAP does not relate to STU or SEC/);
  });
  it('tables in a chain need qualified fields', () => {
    const o = run('LIST STU SEC MST LN MST.PD');
    expect(o.ok).toBe(false);
    expect(o.diagnostics[0].kind).toBe('unqualified-field');
  });
  it('a field from a table not in the path is rejected', () => {
    const o = run('LIST STU SEC STU.LN MST.PD');
    expect(o.ok).toBe(false);
    expect(o.diagnostics[0].message).toMatch(/MST is not in this query's table path/);
  });
  it('TOTAL counts classes per period and per teacher', () => {
    const byPd = run('TOTAL STU SEC MST MST.PD BY MST.PD');
    expect(byPd.result!.rows.reduce((n, r) => n + Number(r.cells[1]), 0)).toBe(byPd.result!.join!.records);
    const t = run('TOTAL STU SEC MST TCH TCH.TE BY TCH.TE IF MST.SM = S');
    expect(t.result!.rows.length).toBeGreaterThan(0);
  });
  it('the Y, F and S terms filter sections', () => {
    const s = run('LIST STU SEC MST STU.LN MST.CN MST.SM IF MST.SM = S');
    expect(rows(s).every((r) => r[2] === 'S')).toBe(true);
    const y = run('LIST STU SEC MST STU.LN MST.CN MST.SM IF MST.SM = Y');
    expect(rows(y).every((r) => r[2] === 'Y')).toBe(true);
    const f = run('LIST STU SEC MST STU.LN MST.CN MST.SM IF MST.SM = F');
    expect(rows(f).every((r) => r[2] === 'F')).toBe(true);
    expect(rows(s).length + rows(f).length + rows(y).length).toBe(run('LIST STU SEC MST STU.LN').result!.rows.length);
  });
  it('a student\'s classes join on school and student number, so student 1 gets only their own classes', () => {
    const o = run('LIST STU SEC MST CRS STU.SC STU.LN MST.CN CRS.CO IF STU.SN = 1', CHECK, true);
    expect(o.result!.rows.length).toBe(CHECK.grades.filter((g) => g.sn === 1).length);
    expect(new Set(o.result!.rows.map((r) => r.cells[0] + ' ' + r.cells[1]))).toEqual(new Set(['80 Sosa']));
  });
  it('KEEP and SKIP still refuse a related table', () => {
    expect(runQuery('KEEP STU SEC IF STU.GR = 9', { includeInactive: false, today: LAB_TODAY, data: PRACTICE.students }).ok).toBe(false);
  });
});

describe('guidance for chains', () => {
  it('click insertion extends the chain only along documented relations', () => {
    const a = insertToken('LIST STU ', 9, 'table', 'SEC');
    expect(a.text).toBe('LIST STU SEC ');
    const b = insertToken(a.text, a.text.length, 'table', 'MST');
    expect(b.text).toBe('LIST STU SEC MST ');
    expect(insertToken(a.text, a.text.length, 'table', 'FAP').hint).toMatch(/FAP does not relate to STU or SEC/);
    const c = insertToken(b.text, b.text.length, 'table', 'CRS');
    expect(c.text).toBe('LIST STU SEC MST CRS ');
    const f = insertToken(c.text, 6, 'field', 'STU.LN');
    expect(f.text).toBe('LIST STU SEC MST CRS STU.LN ');
  });
  it('the status line keeps offering tables after a related table', () => {
    const s = nextStep('LIST STU SEC ', 13);
    expect(s.highlight).toContain('tables');
    expect(s.message).toMatch(/related table code/);
  });
});

describe('exercise 12', () => {
  const ex = EXERCISES.find((e) => e.id === 12)!;
  it('every step solution returns rows on both data sets, and the broken starter does not pass', () => {
    for (const st of ex.steps) {
      for (const b of [PRACTICE, CHECK]) {
        expect(run(st.solution, b).result!.rows.length, st.solution).toBeGreaterThan(0);
      }
    }
    const broken = ex.steps[3];
    for (const b of [PRACTICE, CHECK]) {
      expect(checkStep(broken, broken.starter!, false, [b], LAB_TODAY).pass).toBe(false);
      expect(checkStep(broken, broken.solution, false, [b], LAB_TODAY).pass).toBe(true);
    }
  });
  it('a typed answer in a different order of fields still needs the right columns', () => {
    const st = ex.steps[1];
    expect(checkStep(st, 'LIST STU SEC MST CRS TCH STU.LN MST.PD CRS.CO IF MST.PD = 2', false, [PRACTICE, CHECK], LAB_TODAY).pass).toBe(false);
    expect(checkStep(st, 'LIST STU SEC MST CRS TCH TCH.TE CRS.CO MST.PD STU.LN IF MST.PD = 2', false, [PRACTICE, CHECK], LAB_TODAY).pass).toBe(true);
  });
});
