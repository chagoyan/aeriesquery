import { describe, expect, it } from 'vitest';
import { runQuery } from '../src/engine/evaluator';
import type { Bundle, RunOutput } from '../src/engine/types';
import { BUNDLE_A, BUNDLE_B, TODAY } from './fixtures';

// Every expected value here was worked out by hand from the rows in tests/fixtures.ts and src/data/checkBundle.ts.
function run(q: string, o: { inactive?: boolean; bundle?: Bundle } = {}): RunOutput {
  const b = o.bundle ?? BUNDLE_A;
  return runQuery(q, { includeInactive: o.inactive ?? false, today: TODAY, data: b.students, grades: b.grades, att: b.att });
}
function col(out: RunOutput, code: string): string[] {
  expect(out.ok, JSON.stringify(out.diagnostics)).toBe(true);
  const i = out.result!.columns.findIndex((c) => c.code === code);
  expect(i, `column ${code}`).toBeGreaterThanOrEqual(0);
  return out.result!.rows.map((r) => r.cells[i]);
}
function table(out: RunOutput): string[][] {
  return out.result!.rows.map((r) => r.cells);
}
const err = (q: string) => run(q).diagnostics.find((d) => d.severity === 'error');

describe('STU GRD: grain, ordering and the F query', () => {
  const f = 'LIST STU GRD STU.ID STU.LN STU.FN GRD.PD GRD.M1 IF GRD.M1 = F';
  it('returns one row per matching grade record, ordered by last name, first name, then period', () => {
    expect(table(run(f))).toEqual([
      ['10001', 'Abbott', 'Allan', '1', 'F'],
      ['10002', 'Abbott', 'Beth', '2', 'F'],
      ['10002', 'Abbott', 'Beth', '5', 'F'],
    ]);
  });
  it('shows the row count and the distinct-student count: 3 records for 2 students', () => {
    const j = run(f).result!.join!;
    expect(j).toMatchObject({ table: 'GRD', records: 3, students: 2 });
    expect(j.grain).toMatch(/grade record/);
  });
  it('the inactive box applies to the STU side', () => {
    expect(col(run(f, { inactive: true }), 'STU.ID')).toEqual(['10001', '10002', '10002', '10012']);
    expect(run(f, { inactive: true }).result!.join).toMatchObject({ records: 4, students: 3 });
  });
  it('students with no grade records produce no rows, and records and students are equal when each student has one row', () => {
    const one = run('LIST STU GRD STU.ID GRD.PD IF GRD.PD = 4');
    expect(col(one, 'STU.ID')).toEqual(['10003']);
    expect(one.result!.join).toMatchObject({ records: 1, students: 1 });
  });
  it('BY sorts the joined rows, and ties keep the default order', () => {
    const out = run('LIST STU GRD STU.ID GRD.PD GRD.M1 BY GRD.M1 IF GRD.PD < 8');
    // marks sorted A, A-, ... as text, case-insensitive: "a" < "a-" < "b+" < "f"
    expect(col(out, 'GRD.M1')).toEqual(['A', 'A-', 'B+', 'F', 'F', 'F']);
    expect(col(out, 'STU.ID')).toEqual(['10003', '10001', '20001', '10001', '10002', '10002']);
  });
});

describe('the join key is school code plus student number', () => {
  it('student number 1 at school 200 never picks up school 100 records, and the reverse', () => {
    expect(table(run('LIST STU GRD STU.ID GRD.PD GRD.CN IF STU.ID = 20001'))).toEqual([
      ['20001', '2', '1120'],
      ['20001', '8', '9010'],
    ]);
    expect(table(run('LIST STU GRD STU.ID GRD.PD GRD.CN IF STU.ID = 10001'))).toEqual([
      ['10001', '1', '1140'],
      ['10001', '3', '3320'],
    ]);
  });
  it('on the check data, student 1 gets only their own grade records', () => {
    const out = run('LIST STU GRD STU.ID GRD.M1 IF STU.SN = 1', { bundle: BUNDLE_B });
    expect(col(out, 'STU.ID')).toEqual(['30001', '30001']);
    expect(col(out, 'GRD.M1')).toEqual(['F', 'B+']);
  });
  it('attendance joins the same way', () => {
    expect(table(run('LIST STU ATT STU.ID ATT.DT ATT.AL IF STU.ID = 20001'))).toEqual([['20001', '11/16/2026', 'U']]);
  });
});

describe('marks: contains and equals return different rows', () => {
  it('GRD.M1 : A matches A and A-, GRD.M1 = A matches only A', () => {
    expect(table(run('LIST STU GRD STU.ID GRD.M1 IF GRD.M1 : A'))).toEqual([
      ['10001', 'A-'],
      ['20001', 'A'],
      ['10003', 'A'],
    ]);
    expect(table(run('LIST STU GRD STU.ID GRD.M1 IF GRD.M1 = A'))).toEqual([
      ['20001', 'A'],
      ['10003', 'A'],
    ]);
  });
  it('the D/F/I example from the Aeries query bank works with :', () => {
    const out = run('LIST STU GRD STU.ID GRD.M1 IF GRD.M1 : D OR GRD.M1 : F OR GRD.M1 : I', { bundle: BUNDLE_B });
    expect(new Set(col(out, 'GRD.M1'))).toEqual(new Set(['F', 'D', 'IP'])); // IP (in progress) contains I
  });
});

describe('STU ATT: dates compare as dates', () => {
  it('code U on one date', () => {
    const out = run('LIST STU ATT STU.ID ATT.DT ATT.AL IF ATT.DT = 11/16/2026 AND ATT.AL = U');
    expect(col(out, 'STU.ID')).toEqual(['10001', '20001', '10003']);
    expect(out.result!.legend).toEqual(['U = Unexcused (UEX)']);
  });
  it('a range includes both end dates, and excludes dates outside it', () => {
    const out = run('LIST STU ATT STU.ID ATT.DT ATT.AL IF ATT.DT >= 11/16/2026 AND ATT.DT <= 11/17/2026');
    expect(table(out)).toEqual([
      ['10001', '11/16/2026', 'U'],
      ['10001', '11/17/2026', 'I'],
      ['10002', '11/16/2026', 'X'],
      ['20001', '11/16/2026', 'U'],
      ['10003', '11/16/2026', 'U'],
    ]);
    expect(out.result!.legend).toEqual(['I = Illness (ILL)', 'U = Unexcused (UEX)', 'X = Excused (EXC)']);
  });
  it('strict > and < leave the boundary dates out', () => {
    expect(col(run('LIST STU ATT STU.ID ATT.DT IF ATT.DT > 11/16/2026'), 'ATT.DT')).toEqual(['11/17/2026', '11/20/2026']);
    expect(col(run('LIST STU ATT STU.ID ATT.DT IF ATT.DT < 11/17/2026'), 'ATT.DT')).toEqual(['11/16/2026', '11/16/2026', '11/16/2026', '11/16/2026']);
  });
  it('dates are not compared as text: 2/3/2026 style input still compares by date', () => {
    expect(run('LIST STU ATT STU.ID IF ATT.DT = 11/16/2026').result!.rows).toHaveLength(4);
    expect(err('LIST STU ATT STU.ID IF ATT.DT = not-a-date')?.kind).toBe('bad-value');
  });
  it('inactive students appear only with the box ticked', () => {
    const q = 'LIST STU ATT STU.ID IF ATT.DT = 11/16/2026 AND ATT.AL = U';
    expect(col(run(q, { inactive: true }), 'STU.ID')).toEqual(['10001', '20001', '10003', '10012']);
  });
  it('date functions work on ATT.DT in the field list', () => {
    const out = run('LIST STU ATT STU.ID ATT.DT.MONTH ATT.DT.DAY IF ATT.DT = 11/20/2026');
    expect(table(out)).toEqual([['10003', '11', '20']]);
  });
});

describe('TOTAL over two tables', () => {
  it('TOTAL STU ATT IF counts matching attendance records', () => {
    expect(table(run('TOTAL STU ATT IF ATT.AL = U'))).toEqual([['4']]); // active U records: Allan 1, Carson 2, Cal 1 (Max is inactive)
  });
  it('TOTAL STU GRD IF counts grade records: 3 active F records, 4 with inactive', () => {
    expect(table(run('TOTAL STU GRD IF GRD.M1 = F'))).toEqual([['3']]);
    expect(table(run('TOTAL STU GRD IF GRD.M1 = F', { inactive: true }))).toEqual([['4']]);
  });
  it('grouped totals count records per group', () => {
    expect(table(run('TOTAL STU ATT STU.ID BY STU.ID IF ATT.AL = U'))).toEqual([
      ['1', '10001'],
      ['2', '10003'],
      ['1', '20001'],
    ]);
    expect(table(run('TOTAL STU GRD GRD.PD BY GRD.PD IF GRD.M1 = F'))).toEqual([
      ['1', '1'],
      ['1', '2'],
      ['1', '5'],
    ]);
  });
  it('an overall count over all active grade records is 7, and 8 with inactive', () => {
    expect(table(run('TOTAL STU GRD'))).toEqual([['7']]);
    expect(table(run('TOTAL STU GRD', { inactive: true }))).toEqual([['8']]);
  });
});

describe('qualified fields are required in two-table queries', () => {
  it('an unqualified field is rejected with the qualified spelling suggested', () => {
    const d = err('LIST STU GRD LN');
    expect(d?.kind).toBe('unqualified-field');
    expect(d?.detail).toMatch(/STU\.LN/);
  });
  it('is required in BY and in IF as well', () => {
    expect(err('LIST STU GRD STU.LN BY LN')?.kind).toBe('unqualified-field');
    expect(err('LIST STU GRD STU.LN IF GRD.M1 = F AND GR = 12')?.kind).toBe('unqualified-field');
    expect(err('LIST STU GRD STU.LN IF M1 = F')?.kind).toBe('unqualified-field');
  });
  it('a field from the table that is not in the path is rejected', () => {
    expect(err('LIST STU GRD STU.LN ATT.DT')?.message).toMatch(/ATT is not in this query's table path/);
    expect(err('LIST STU GRD.PD')?.message).toMatch(/GRD is not in this query's table path/);
  });
  it('qualified fields still work in a single-table query', () => {
    expect(col(run('LIST STU STU.LN IF STU.GR = 11'), 'LN')).toEqual(['Davidson', 'Owens', 'Smith']);
  });
  it('a bare right-hand word in a two-table query is text, and a qualified one is a field', () => {
    const out = run('LIST STU GRD STU.ID GRD.M1 IF GRD.M1 = F');
    expect(out.diagnostics.filter((d) => d.kind === 'info')).toHaveLength(0);
    const f2f = run('LIST STU GRD STU.ID GRD.PD IF GRD.TN > STU.CU');
    expect(f2f.diagnostics.some((d) => d.kind === 'info')).toBe(true);
  });
});

describe('unsupported table paths are rejected with guidance', () => {
  it('a path must start with STU: GRD STU is rejected and says why', () => {
    const d = err('LIST GRD STU STU.LN GRD.M1')!;
    expect(d.message).toMatch(/Start the table path with STU/);
    expect(d.detail).toMatch(/STU SEC MST works/);
    expect(d.detail).toMatch(/Try: LIST STU GRD/);
  });
  it('a standalone ATT or GRD path is not supported', () => {
    expect(err('LIST ATT ATT.DT')?.message).toMatch(/Start the table path with STU/);
    expect(err('TOTAL GRD')?.message).toMatch(/Start the table path with STU/);
  });
  it('three tables, repeated tables and unsimulated tables are rejected', () => {
    expect(err('LIST STU GRD GRD STU.LN')?.message).toMatch(/already in the table path/);
    expect(err('LIST STU GRD STU.LN ATT')?.message).toMatch(/Put ATT in the table path/);
    expect(err('LIST STU STU STU.LN')?.message).toMatch(/already the first table/);
    expect(err('LIST STU ABS')?.message).toMatch(/not simulated/);
    expect(err('LIST ABS')?.message).toMatch(/not simulated/);
  });
  it('a related table placed after the fields is rejected with the right place', () => {
    expect(err('LIST STU LN GRD')?.message).toMatch(/Put GRD in the table path, before any fields/);
  });
  it('an unknown table is still "Invalid table code"', () => {
    expect(err('LIST XYZ')?.message).toBe('Invalid table code');
  });
  it('period attendance codes are not simulated', () => {
    expect(err('LIST STU ATT STU.LN ATT.A0')?.message).toBe('Period attendance is not simulated.');
    expect(err('LIST STU ATT STU.LN IF ATT.A3 = U')?.message).toBe('Period attendance is not simulated.');
  });
});

describe('single-table behavior is unchanged', () => {
  it('has no join info and no legend', () => {
    const r = run('LIST STU LN GR').result!;
    expect(r.join).toBeUndefined();
    expect(r.legend).toBeUndefined();
  });
});
