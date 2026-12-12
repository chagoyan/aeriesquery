import { describe, expect, it } from 'vitest';
import { bundleOptions, runQuery } from '../src/engine/evaluator';
import { CHECK, PRACTICE } from '../src/data/bundles';
import { HISTORY } from '../src/data/history';
import { LAB_TODAY } from '../src/data/helpers';
import { insertToken } from '../src/engine/insert';
import { relatedAfter } from '../src/engine/schema';
import type { Bundle, RunOutput } from '../src/engine/types';
import { EXERCISES } from '../src/exercises/exercises';
import { checkStep } from '../src/exercises/checker';

function run(q: string, b: Bundle = PRACTICE, includeInactive = false): RunOutput {
  return runQuery(q, bundleOptions(b, includeInactive, LAB_TODAY));
}
const rows = (o: RunOutput) => o.result!.rows.map((r) => r.cells);
const err = (q: string) => run(q).diagnostics.find((d) => d.severity === 'error');
const active = (b: Bundle) => b.students.filter((s) => s.tg.trim() === '');

describe('STU to TCH', () => {
  it('a student gets their own teacher through STU.CU, and a student with CU 0 has no row', () => {
    for (const b of [PRACTICE, CHECK]) {
      const want = active(b).filter((s) => s.cu !== 0 && b.tch!.some((t) => t.sc === s.sc && t.tn === s.cu));
      expect(run('LIST STU TCH STU.NM TCH.TN', b).result!.rows.length).toBe(want.length);
      expect(rows(run('LIST STU TCH STU.SC STU.SN TCH.TN', b)).every((r) => want.find((s) => s.sc === r[0] && s.sn === Number(r[1]))!.cu === Number(r[2]))).toBe(true);
      expect(rows(run('LIST STU TCH STU.SC TCH.SC', b)).every((r) => r[0] === r[1])).toBe(true);
    }
  });
  it('every CU in the practice and check data points at a teacher record', () => {
    for (const b of [PRACTICE, CHECK]) for (const s of b.students) if (s.cu !== 0) expect(b.tch!.some((t) => t.sc === s.sc && t.tn === s.cu), `CU ${s.sc}-${s.cu}`).toBe(true);
  });
  it('TOTAL STU TCH counts students per teacher', () => {
    const o = run('TOTAL STU TCH TCH.TE BY TCH.TE');
    const sum = rows(o).reduce((n, r) => n + Number(r[0]), 0);
    expect(sum).toBe(run('LIST STU TCH TCH.TE').result!.rows.length);
  });
});

describe('start-anywhere paths', () => {
  it('a single table other than STU lists its own fields', () => {
    const o = run('LIST TCH');
    expect(o.result!.rows.length).toBe(PRACTICE.tch!.length);
    expect(o.result!.columns.map((c) => c.code)).toEqual(['SC', 'TN', 'TE', 'TF', 'TLN', 'EM', 'ID', 'RM']);
    expect(o.result!.join?.noun).toBe('teacher');
    expect(o.result!.rows.every((r) => r.key === undefined)).toBe(true);
  });
  it('MST CRS TCH gives one row per section, matching the data', () => {
    const o = run('LIST MST CRS TCH MST.SC MST.SE MST.PD CRS.CO TCH.TE IF MST.PD = 2');
    expect(o.result!.rows.length).toBe(PRACTICE.mst!.filter((m) => m.pd === 2).length);
    for (const m of PRACTICE.mst!.filter((x) => x.pd === 2)) {
      const hit = rows(o).find((r) => r[0] === m.sc && r[1] === String(m.se));
      expect(hit![3]).toBe(PRACTICE.crs!.find((c) => c.cn === m.cn)!.co);
      expect(hit![4], `section ${m.sc}-${m.se}`).toBe(PRACTICE.tch!.find((t) => t.sc === m.sc && t.tn === m.tn)!.te);
    }
    expect(o.result!.join?.noun).toBe('section');
  });
  it('CRS MST expands each course to its sections, and TCH MST to the teacher\'s sections', () => {
    expect(run('LIST CRS MST CRS.CN MST.SE').result!.rows.length).toBe(PRACTICE.mst!.filter((m) => PRACTICE.crs!.some((c) => c.cn === m.cn)).length);
    for (const t of PRACTICE.tch!.filter((x) => PRACTICE.mst!.some((m) => m.sc === x.sc && m.tn === x.tn))) {
      const o = run(`LIST TCH MST TCH.TE MST.SC MST.SE IF TCH.SC = ${t.sc} AND TCH.TN = ${t.tn}`);
      expect(o.result!.rows.length, `teacher ${t.sc}-${t.tn}`).toBe(PRACTICE.mst!.filter((m) => m.sc === t.sc && m.tn === t.tn).length);
      expect(rows(o).every((r) => r[1] === t.sc)).toBe(true);
    }
  });
  it('STU fields are rejected on a path that does not include STU', () => {
    expect(err('LIST MST STU.LN')?.message).toMatch(/STU is not in this query's table path/);
  });
  it('a chain that does not relate returns no data with an explanation', () => {
    const o = run('LIST MST SEC MST.SE');
    expect(o.ok).toBe(true);
    expect(o.result!.rows.length).toBe(0);
    expect(o.diagnostics.some((d) => /does not relate/.test(d.message))).toBe(true);
  });
  it('STU cannot follow another table, and KEEP stays STU only', () => {
    expect(err('LIST MST STU')?.message).toMatch(/STU can only be the first table/);
    expect(err('KEEP TCH IF TCH.TN = 1')?.message).toMatch(/STU only/);
  });
  it('relatedAfter depends on the path', () => {
    expect(relatedAfter(['STU'])).toContain('TCH');
    expect(relatedAfter(['STU', 'TCH'])).toEqual(['ATT', 'GRD', 'SEC', 'AHS', 'IDN', 'CSE', 'FOF', 'CON', 'TST', 'FLG', 'ADS', 'LAC', 'PGMS']);
    expect(relatedAfter(['STU', 'SEC', 'MST', 'TCH'])).toEqual(['CRS', 'ATT', 'GRD', 'AHS', 'IDN', 'CSE', 'FOF', 'CON', 'TST', 'FLG', 'ADS', 'LAC', 'PGMS']);
    expect(relatedAfter(['STU', 'ADS'])).toContain('DSP');
    expect(relatedAfter(['STU'])).not.toContain('DSP');
    expect(relatedAfter(['CRS'])).toEqual(['MST']);
    expect(relatedAfter(['TCH'])).toEqual(['MST']);
    expect(relatedAfter(['MST', 'CRS'])).toEqual(['TCH']);
  });
  it('clicking a table inserts a base table first and respects the path rules', () => {
    expect(insertToken('LIST ', 5, 'table', 'MST').text).toBe('LIST MST ');
    const a = insertToken('LIST MST ', 9, 'table', 'CRS');
    expect(a.text).toBe('LIST MST CRS ');
    expect(insertToken(a.text, a.text.length, 'table', 'SEC').hint).toMatch(/SEC does not relate to MST or CRS/);
    expect(insertToken('LIST STU TCH ', 13, 'table', 'AHS').text).toBe('LIST STU TCH AHS ');
  });
});

describe('NULL', () => {
  it('= NULL finds a blank date and # NULL a filled one', () => {
    for (const b of [PRACTICE, CHECK]) {
      const act = b.fof!.filter((f) => f.ed === '' && active(b).some((s) => s.sc === f.sc && s.sn === f.sn));
      expect(run('LIST STU FOF STU.SN FOF.ED IF FOF.ED = NULL', b).result!.rows.length).toBe(act.length);
      const ended = b.fof!.filter((f) => f.ed !== '' && active(b).some((s) => s.sc === f.sc && s.sn === f.sn));
      expect(run('LIST STU FOF STU.SN IF FOF.ED # NULL', b).result!.rows.length).toBe(ended.length);
    }
  });
  it('blank exit dates print as an empty cell, and both bundles have active and ended plans', () => {
    for (const b of [PRACTICE, CHECK]) {
      expect(b.fof!.some((f) => f.ed === '')).toBe(true);
      expect(b.fof!.some((f) => f.ed !== '')).toBe(true);
      expect(b.cse!.some((c) => c.xd === '')).toBe(true);
    }
    expect(rows(run('LIST STU IDN CSE CSE.XD IF CSE.XD = NULL')).every((r) => r[0] === '')).toBe(true);
  });
});

describe('the ? description suffix', () => {
  it('adds the description of a code', () => {
    const o = run('LIST STU IDN CSE CSE.DI CSE.DI? IF CSE.DI > 0');
    expect(o.result!.columns.map((c) => c.code)).toEqual(['CSE.DI', 'CSE.DI?']);
    expect(rows(o).every((r) => r[1].length > 0)).toBe(true);
    const a = run('LIST STU ATT ATT.AL ATT.AL? IF ATT.AL = U');
    expect(rows(a)[0]).toEqual(['U', 'Unexcused']);
  });
  it('unqualified in a one-table query', () => {
    const o = run('LIST STU LN LF LF? IF LF = 3');
    expect(rows(o)[0][2]).toBe('English Learner (EL)');
  });
  it('is refused where it cannot work', () => {
    expect(err('LIST STU ID BD?')?.message).toMatch(/BD\? has no description list/);
    expect(err('LIST STU LN? ')?.message).toMatch(/no description list/);
    expect(err('LIST STU LF IF LF? = 3')?.message).toMatch(/cannot be used after IF/);
    expect(err('LIST STU LF BY LF?')?.message).toMatch(/cannot be used after BY/);
    expect(err('TOTAL STU LF? BY LF?')?.message).toMatch(/cannot be used after BY/);
  });
});

describe('math in the field list', () => {
  it('whole numbers divide to whole numbers, and 1.0 makes decimals', () => {
    // 1001: history 76 enrolled, 65 present (see history data)
    const h = HISTORY.find((x) => x.sn === 1001 && x.sc === '80')!;
    const o = run('LIST STU AHS STU.SN (( 100 * AHS.PR / AHS.EN )) (( 1.0 * AHS.PR / AHS.EN * 100 )) IF STU.SN = 1001 AND STU.SC = "80"');
    const r = rows(o)[0];
    expect(r[1]).toBe(String(Math.trunc((100 * h.pr) / h.en)));
    expect(Number(r[2])).toBeCloseTo((100 * h.pr) / h.en, 5);
    expect(r[2]).toMatch(/\.\d+$/);
  });
  it('adds, subtracts and respects precedence and parentheses', () => {
    const base = 'LIST STU STU.SN IF STU.SN = 1001 AND STU.SC = "80"';
    void base;
    const v = (e: string) => rows(run(`LIST STU (( ${e} )) IF GR = 9`))[0][0];
    expect(v('2 + 3 * 4')).toBe('14');
    expect(v('( 2 + 3 ) * 4')).toBe('20');
    expect(v('7 / 2')).toBe('3');
    expect(v('7.0 / 2')).toBe('3.5');
    expect(v('10 - 4 - 3')).toBe('3');
  });
  it('the column label is the expression and the column is numeric', () => {
    const o = run('LIST STU (( GR + 1 )) IF GR = 9');
    expect(o.result!.columns[0]).toEqual({ code: '(( GR + 1 ))', description: 'Calculated', heading: '(( GR + 1 ))', type: 'number' });
    expect(rows(o)[0][0]).toBe('10');
  });
  it('some practice students have 0 days enrolled, so an unguarded percent fails', () => {
    expect(run('LIST STU AHS STU.NM (( 100 * AHS.PR / AHS.EN ))').ok).toBe(false);
    expect(run('LIST STU AHS STU.NM (( 100 * AHS.PR / AHS.EN )) IF AHS.EN # 0').ok).toBe(true);
  });
  it('dividing by zero is an error, and a condition that leaves those rows out avoids it', () => {
    const bad = run('LIST STU (( 100 / ( GR - 9 ) )) IF GR >= 9');
    expect(bad.ok).toBe(false);
    expect(bad.diagnostics[0].message).toMatch(/Divide by zero/);
    expect(run('LIST STU (( 100 / ( GR - 9 ) )) IF GR > 9').ok).toBe(true);
  });
  it('is refused in TOTAL, BY and IF, and malformed math is explained', () => {
    expect(err('TOTAL STU (( GR + 1 ))')?.message).toMatch(/Math cannot be used in a TOTAL/);
    expect(err('TOTAL STU (( GR + 1 )) BY (( GR + 1 ))')?.message).toMatch(/Math can only be used in a LIST field list/);
    expect(err('LIST STU GR BY (( GR + 1 ))')?.message).toMatch(/Math can only be used in a LIST field list/);
    expect(err('LIST STU GR IF (( GR + 1 )) > 5')?.message).toMatch(/Math can only be used in a LIST field list/);
    expect(err('LIST STU (( GR + ))')?.message).toMatch(/ends too early/);
    expect(err('LIST STU (( GR + 1 ')?.message).toMatch(/never closed/);
    expect(err('LIST STU (( LN + 1 ))')?.message).toMatch(/not a number field/);
    expect(err('LIST STU (( GR + 1 BY GR')?.message).toMatch(/never closed/);
    expect(err('LIST STU (( ))')?.message).toMatch(/Nothing between/);
  });
  it('math chips insert into the field list', () => {
    const r = insertToken('LIST STU AHS ', 13, 'math', '((');
    expect(r.text).toBe('LIST STU AHS (( ');
  });
});

describe('AHS, CSE, FOF, FAP data', () => {
  it('AHS rows add up and use the seeded history where there is one', () => {
    for (const b of [PRACTICE, CHECK]) {
      for (const a of b.ahs!) {
        expect(a.pr + a.ab).toBe(a.en);
        expect(a.ae + a.au).toBe(a.ab);
      }
      expect(b.ahs!.length).toBe(b.students.length);
    }
    const h = HISTORY.find((x) => x.sc === '80' && x.sn === 1001)!;
    const a = PRACTICE.ahs!.find((x) => x.sc === '80' && x.sn === 1001)!;
    expect([a.en, a.pr]).toEqual([h.en, h.pr]);
  });
  it('invented IEP and 504 records belong to real students, with plausible dates', () => {
    for (const b of [PRACTICE, CHECK]) {
      for (const r of [...b.cse!, ...b.fof!]) expect(b.students.some((s) => s.sc === r.sc && s.sn === r.sn)).toBe(true);
      for (const f of b.fof!) if (f.sd !== '') expect(f.rd > f.sd).toBe(true);
      // A plan still being written has no dates and no accommodations.
      for (const f of b.fof!) if (f.sd === '') expect([f.ed, f.rd, b.fap!.some((x) => x.sn === f.sn && x.plan === f.plan)]).toEqual(['', '', false]);
      for (const f of b.fap!) expect(b.fof!.filter((x) => x.sc === f.sc && x.sn === f.sn && x.plan === f.plan)).toHaveLength(1);
      for (const c of b.cse!) if (c.xd !== '') expect(c.xd > c.ed).toBe(true);
    }
  });
  it('the Tier II student fields are invented and use the .invalid domain', () => {
    expect(PRACTICE.students.every((s) => s.sem.endsWith('@practice.invalid'))).toBe(true);
    const o = run('LIST STU SEM CNS LF IF GR = 12');
    expect(o.result!.columns.map((c) => c.code)).toEqual(['SEM', 'CNS', 'LF']);
    expect(o.result!.columns.map((c) => c.heading)).toEqual(['StuEmail', 'Counselor', 'LangFlu']);
    expect(run('LIST STU').result!.columns.length).toBe(16);
  });
  it('STU TCH AHS and STU TCH IDN CSE chains run', () => {
    expect(run('LIST STU TCH AHS STU.NM TCH.TE AHS.AB').result!.rows.length).toBe(run('LIST STU TCH STU.NM').result!.rows.length);
    expect(run('LIST STU TCH IDN CSE STU.NM TCH.TE CSE.DI?').result!.rows.length).toBeGreaterThan(0);
  });
  it('FAP expands a plan to its accommodations', () => {
    const o = run('LIST STU FOF FAP STU.SN FAP.CD');
    const want = PRACTICE.fap!.filter((f) => active(PRACTICE).some((s) => s.sc === f.sc && s.sn === f.sn)).length;
    expect(o.result!.rows.length).toBe(want);
    expect(o.result!.join?.noun).toBe('accommodation');
  });
});

describe('exercises 13 to 15', () => {
  for (const id of [13, 14, 15]) {
    const ex = EXERCISES.find((e) => e.id === id)!;
    it(`exercise ${id}: every query step passes with its own solution and returns rows on both data sets`, () => {
      for (const st of ex.steps.filter((x) => !x.noQuery)) {
        for (const b of [PRACTICE, CHECK]) {
          expect(run(st.solution, b).result?.rows.length, st.solution).toBeGreaterThan(0);
          expect(checkStep(st, st.solution, false, [b], LAB_TODAY).pass, st.solution).toBe(true);
        }
      }
    });
    it(`exercise ${id}: a fix-it starter does not pass`, () => {
      for (const st of ex.steps.filter((x) => x.starter)) {
        expect(checkStep(st, st.starter!, false, [PRACTICE, CHECK], LAB_TODAY).pass).toBe(false);
      }
    });
  }
  it('the whole-number percent step does not accept the decimal version', () => {
    const st = EXERCISES.find((e) => e.id === 14)!.steps[0];
    expect(checkStep(st, 'LIST STU AHS STU.NM AHS.PR AHS.EN (( 1.0 * AHS.PR / AHS.EN * 100 ))', false, [PRACTICE], LAB_TODAY).pass).toBe(false);
  });
});

describe('more table links (Db Defs Related Tables)', () => {
  it('STU CSE gives the same rows as STU IDN CSE', () => {
    for (const b of [PRACTICE, CHECK]) expect(rows(run('LIST STU CSE STU.ID CSE.DI CSE.ED', b))).toEqual(rows(run('LIST STU IDN CSE STU.ID CSE.DI CSE.ED', b)));
  });
  it('STU SEC CRS gives the same course titles as STU SEC MST CRS', () => {
    for (const b of [PRACTICE, CHECK]) expect(rows(run('LIST STU SEC CRS STU.SN SEC.SE CRS.CO', b))).toEqual(rows(run('LIST STU SEC MST CRS STU.SN SEC.SE CRS.CO', b)));
  });
  it('STU GRD MST joins each grade record to its own section', () => {
    for (const b of [PRACTICE, CHECK]) {
      const o = run('LIST STU GRD MST GRD.SE MST.SE GRD.CN MST.CN', b);
      expect(o.result!.rows.length).toBeGreaterThan(0);
      expect(rows(o).every((r) => r[0] === r[1] && r[2] === r[3])).toBe(true);
    }
  });
  it('AHS, FOF, CON, TST and FLG can follow IDN with the same rows as after STU', () => {
    for (const [t, f] of [['AHS', 'AHS.EN'], ['FOF', 'FOF.MT'], ['CON', 'CON.RL'], ['TST', 'TST.PL'], ['FLG', 'FLG.TC']]) {
      expect(rows(run(`LIST STU IDN ${t} STU.ID ${f}`))).toEqual(rows(run(`LIST STU ${t} STU.ID ${f}`)));
    }
  });
});

describe('exercise 15 accepts STU CSE', () => {
  it('the CSE step passes with STU CSE as well as STU IDN CSE', () => {
    const step = EXERCISES.flatMap((e) => e.steps).find((s) => s.solution === 'LIST STU IDN CSE STU.NM CSE.DI? CSE.ED IF CSE.DI > 0 AND CSE.XD = NULL')!;
    expect(step).toBeDefined();
    expect(checkStep(step, 'LIST STU CSE STU.NM CSE.DI? CSE.ED IF CSE.DI > 0 AND CSE.XD = NULL', false, [PRACTICE, CHECK], LAB_TODAY).pass).toBe(true);
  });
});
