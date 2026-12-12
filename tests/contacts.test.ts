import { describe, expect, it } from 'vitest';
import { runQuery } from '../src/engine/evaluator';
import { CHECK, PRACTICE } from '../src/data/bundles';
import { LAB_TODAY } from '../src/data/helpers';
import { relatedAfter } from '../src/engine/schema';
import type { Bundle, RunOutput } from '../src/engine/types';
import { EXERCISES } from '../src/exercises/exercises';
import { checkStep } from '../src/exercises/checker';

function run(q: string, b: Bundle = PRACTICE): RunOutput {
  return runQuery(q, { includeInactive: false, today: LAB_TODAY, data: b.students, grades: b.grades, att: b.att, sec: b.sec, mst: b.mst, crs: b.crs, tch: b.tch, ahs: b.ahs, cse: b.cse, fof: b.fof, fap: b.fap, con: b.con, tst: b.tst, flg: b.flg });
}
const rows = (o: RunOutput) => o.result!.rows.map((r) => r.cells);
const active = (b: Bundle) => b.students.filter((s) => s.tg.trim() === '');

describe('CON, TST and FLG', () => {
  it('follow STU, and after them only the other tables related to STU can be added', () => {
    for (const t of ['CON', 'TST', 'FLG'] as const) {
      expect(relatedAfter(['STU']).includes(t)).toBe(true);
      expect(relatedAfter(['STU', t])).toEqual(relatedAfter(['STU']).filter((x) => x !== t));
    }
  });
  it('every active student has exactly one primary contact, and contacts are invented', () => {
    for (const b of [PRACTICE, CHECK]) {
      const out = run('LIST STU CON STU.SC STU.SN CON.EM IF CON.PC = Y', b);
      expect(out.ok).toBe(true);
      expect(out.result!.rows.length).toBe(active(b).length);
      expect(rows(out).every((r) => r[2] === '' || r[2].endsWith('@practice.invalid'))).toBe(true);
    }
  });
  it('some contacts have no email, and " " finds them', () => {
    const out = run('LIST STU CON STU.ID CON.RL? CON.EM IF CON.EM = " "');
    expect(out.ok).toBe(true);
    expect(out.result!.rows.length).toBeGreaterThan(0);
    expect(rows(out).every((r) => r[2] === '' && ['Mother', 'Father', 'Guardian'].includes(r[1]))).toBe(true);
  });
  it('the overall ELPAC record gives one level from 1 to 4 per student', () => {
    for (const b of [PRACTICE, CHECK]) {
      const out = run('LIST STU TST STU.SC STU.SN TST.PL IF TST.ID = ELPAC AND TST.PT = 0', b);
      expect(out.ok).toBe(true);
      const r = rows(out);
      expect(r.length).toBeGreaterThan(0);
      expect(new Set(r.map((x) => `${x[0]}:${x[1]}`)).size).toBe(r.length);
      expect(r.every((x) => [1, 2, 3, 4].includes(Number(x[2])))).toBe(true);
    }
    const noPart = run('LIST STU TST STU.SN TST.PL IF TST.ID = ELPAC');
    expect(noPart.result!.rows.length).toBeGreaterThan(run('LIST STU TST STU.SN TST.PL IF TST.ID = ELPAC AND TST.PT = 0').result!.rows.length);
  });
  it('TOTAL counts students per ELPAC level', () => {
    const out = run('TOTAL STU TST TST.PL BY TST.PL IF TST.ID = ELPAC AND TST.PT = 0');
    expect(out.ok).toBe(true);
    const sum = rows(out).reduce((n, r) => n + Number(r[0]), 0);
    expect(sum).toBe(run('LIST STU TST STU.SN IF TST.ID = ELPAC AND TST.PT = 0').result!.rows.length);
  });
  it('flags exist for some students and hold no health details', () => {
    const out = run('LIST STU FLG STU.ID FLG.TC FLG.CO');
    expect(out.ok).toBe(true);
    expect(out.result!.rows.length).toBeGreaterThan(0);
    expect(rows(out).every((r) => ['MED', 'ATT', 'FEE'].includes(r[1]) && r[2] === '')).toBe(true);
  });
  it('FLG holds flags on several tables, so medical alerts need IF FLG.TC = MED', () => {
    const all = rows(run('LIST STU FLG STU.ID FLG.TC'));
    const med = rows(run('LIST STU FLG STU.ID FLG.TC IF FLG.TC = MED'));
    expect(new Set(all.map((r) => r[1]))).toEqual(new Set(['MED', 'ATT', 'FEE']));
    expect(med.length).toBeGreaterThan(0);
    expect(med.length).toBeLessThan(all.length);
    expect(med.every((r) => r[1] === 'MED')).toBe(true);
    // At most one flag per table for a student (FLG's key is PID and TC).
    expect(new Set(all.map((r) => r.join('|'))).size).toBe(all.length);
  });
  it('FLG.TX is not a field: Aeries has no such field', () => {
    expect(run('LIST STU FLG STU.ID FLG.TX').ok).toBe(false);
  });
  it('a table may relate to any earlier table: STU CON TST joins both to the student', () => {
    const out = run('LIST STU CON TST STU.ID CON.EM TST.ID');
    expect(out.result!.rows.length).toBeGreaterThan(0);
    expect(out.diagnostics.some((d) => /does not relate/.test(d.message))).toBe(false);
    expect(out.diagnostics.some((d) => /CON and TST each repeat per student/.test(d.message))).toBe(true);
    expect(out.result!.join).toMatchObject({ noun: 'combined' });
  });
  it('a chain that does not relate says so', () => {
    const out = run('LIST STU CON FAP STU.ID');
    expect(out.result!.rows.length).toBe(0);
    expect(out.diagnostics.find((d) => d.severity === 'info')!.message).toMatch(/FAP does not relate to STU or CON/);
  });
  it('exercise 16 solutions pass on practice and check data', () => {
    const ex = EXERCISES.find((e) => e.id === 16)!;
    ex.steps.forEach((st, i) => {
      if (st.solution) for (const b of [PRACTICE, CHECK]) expect(checkStep(st, st.solution, false, [b], LAB_TODAY).pass, `step ${i + 1}`).toBe(true);
    });
  });
});
