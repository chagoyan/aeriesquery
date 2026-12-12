import { describe, expect, it } from 'vitest';
import { runQuery } from '../src/engine/evaluator';
import type { Dataset, RunOutput } from '../src/engine/types';
import { FIX_A, FIX_B, TODAY } from './fixtures';

function run(q: string, o: { includeInactive?: boolean; data?: Dataset } = {}): RunOutput {
  return runQuery(q, { includeInactive: o.includeInactive ?? false, today: TODAY, data: o.data ?? FIX_A });
}
function col(out: RunOutput, code: string): string[] {
  const r = out.result!;
  const i = r.columns.findIndex((c) => c.code === code);
  expect(i, `column ${code} should exist`).toBeGreaterThanOrEqual(0);
  return r.rows.map((row) => row.cells[i]);
}
function codes(out: RunOutput): string[] {
  return out.result!.columns.map((c) => c.code);
}
function table(out: RunOutput): string[][] {
  return out.result!.rows.map((r) => r.cells);
}
function kinds(out: RunOutput): string[] {
  return out.diagnostics.map((d) => d.kind);
}

describe('LIST STU basics', () => {
  it('shows every simulated STU field in order, active students only, last name then first name', () => {
    const out = run('LIST STU');
    expect(out.ok).toBe(true);
    expect(codes(out)).toEqual(['SC', 'SN', 'LN', 'FN', 'MN', 'ID', 'SX', 'GN', 'GR', 'BD', 'PG', 'CU', 'TG', 'LF', 'SEM', 'CNS']);
    expect(col(out, 'ID')).toEqual(['10001', '10002', '20001', '10003', '10004', '10005', '10007', '10006', '10008', '10009', '10010', '10011', '10013']);
  });

  it('heads columns with the Aeries field descriptions and says that Aeries lists every STU field', () => {
    const out = run('LIST STU');
    expect(out.result!.columns.map((c) => c.heading)).toEqual([
      'School', 'Student#', 'Last Name', 'First Name', 'Middle Name', 'Student ID', 'Sex', 'Gender', 'Grade', 'Birthdate',
      'Parent/guardian', 'Tchr Num', 'Tag', 'LangFlu', 'StuEmail', 'Counselor',
    ]);
    expect(out.result!.note).toMatch(/every student field/);
    expect(run('LIST STU LN').result!.note).toBeUndefined();
    expect(run('LIST STU SEC').result!.note).toBeUndefined();
  });

  it('numbers a heading that repeats, as Aeries does (Extn, Extn1, Extn2)', () => {
    const out = run('LIST STU SEC STU.SN SEC.SN STU.LN');
    expect(out.ok).toBe(true);
    expect(out.result!.columns.map((c) => c.heading)).toEqual(['Student#', 'Student#1', 'Last Name']);
    expect(run('LIST STU LN LN LN').result!.columns.map((c) => c.heading)).toEqual(['Last Name', 'Last Name1', 'Last Name2']);
  });

  it('heads a TOTAL result Total Rcds first, then field codes, as Aeries does', () => {
    expect(run('TOTAL STU GR BY GR').result!.columns.map((c) => c.heading)).toEqual(['Total Rcds', 'GR']);
    expect(run('TOTAL STU').result!.columns.map((c) => c.heading)).toEqual(['Total Rcds']);
  });

  it('includes inactive students (TG = I) when the checkbox is on', () => {
    const out = run('LIST STU ID', { includeInactive: true });
    expect(col(out, 'ID')).toEqual(['10001', '10002', '20001', '10003', '10004', '10005', '10007', '10006', '10008', '10009', '10010', '10011', '10012', '10013', '10014']);
  });

  it('keeps selected columns in the typed order', () => {
    const out = run('LIST STU LN ID FN IF GR = 12');
    expect(codes(out)).toEqual(['LN', 'ID', 'FN']);
    expect(table(out)).toEqual([
      ['Abbott', '10001', 'Allan'],
      ['Carson', '10003', 'Dana'],
      ['Garcia', '10007', 'Hana'],
      ['Robinson', '10011', 'Lou'],
    ]);
  });

  it('accepts table-qualified field codes', () => {
    const out = run('LIST STU STU.LN STU.FN IF GR = 9');
    expect(table(out)).toEqual([
      ['Edwards', 'Fay'],
      ['Nelson', 'Ian'],
    ]);
  });
});

describe('BY sorting', () => {
  it('sorts by several keys', () => {
    const out = run('LIST STU ID LN FN GR BY GR LN FN');
    expect(col(out, 'ID')).toEqual(['10005', '10008', '10002', '20001', '10006', '10010', '10004', '10009', '10013', '10001', '10003', '10007', '10011']);
  });

  it('sorts numeric fields numerically, not as text', () => {
    // As text, SN 10 would sort before 2.
    const out = run('LIST STU ID SN BY SN');
    expect(col(out, 'ID')).toEqual(['10001', '20001', '10002', '10003', '10004', '10005', '10006', '10007', '10008', '10009', '10010', '10011', '10013']);
  });

  it('reverses with DESC, REV and ^, keeping ties in default order', () => {
    const expected = ['10013', '10011', '10010', '10009', '10008', '10006', '10007', '10005', '10004', '10003', '10001', '10002', '20001'];
    expect(col(run('LIST STU ID BY LN DESC'), 'ID')).toEqual(expected);
    expect(col(run('LIST STU ID BY LN REV'), 'ID')).toEqual(expected);
    expect(col(run('LIST STU ID BY LN ^'), 'ID')).toEqual(expected);
  });

  it('allows mixed directions', () => {
    const out = run('LIST STU ID BY GR DESC LN');
    expect(col(out, 'ID')).toEqual(['10001', '10003', '10007', '10011', '10004', '10009', '10013', '10002', '20001', '10006', '10010', '10005', '10008']);
  });

  it('sorts dates by calendar order (Aeries BD CU example)', () => {
    const out = run('LIST STU ID FN LN SX GR BD CU BY BD CU');
    expect(col(out, 'ID')).toEqual(['10011', '10007', '10001', '10003', '10004', '10013', '10009', '10006', '20001', '10010', '10002', '10005', '10008']);
    expect(col(out, 'BD')[0]).toBe('02/14/2008');
  });
});

describe('IF conditions (Aeries examples and operators)', () => {
  it('GR = 12', () => {
    expect(col(run('LIST STU ID FN LN GR IF GR = 12'), 'ID')).toEqual(['10001', '10003', '10007', '10011']);
    expect(col(run('LIST STU ID IF GR = 12', { includeInactive: true }), 'ID')).toEqual(['10001', '10003', '10007', '10011', '10014']);
  });

  it('GR = 12 AND SX = M', () => {
    const out = run('LIST STU FN LN GR SX IF GR = 12 AND SX = M');
    expect(col(out, 'LN')).toEqual(['Abbott', 'Robinson']);
  });

  it('GR = 10 OR GR = 12', () => {
    expect(col(run('LIST STU ID FN LN GR SX IF GR = 10 OR GR = 12'), 'ID')).toEqual(['10001', '10002', '20001', '10003', '10007', '10006', '10010', '10011']);
  });

  it('GR > 10, GR < 11 and GR # 10', () => {
    expect(col(run('LIST STU ID IF GR > 10'), 'ID')).toEqual(['10001', '10003', '10004', '10007', '10009', '10011', '10013']);
    expect(col(run('LIST STU ID IF GR < 11'), 'ID')).toEqual(['10002', '20001', '10005', '10006', '10008', '10010']);
    expect(col(run('LIST STU ID IF GR # 10'), 'ID')).toEqual(['10001', '10003', '10004', '10005', '10007', '10008', '10009', '10011', '10013']);
  });

  it('accepts >= and <=', () => {
    expect(col(run('LIST STU ID IF GR >= 11'), 'ID')).toEqual(['10001', '10003', '10004', '10007', '10009', '10011', '10013']);
    expect(col(run('LIST STU ID IF GR <= 9'), 'ID')).toEqual(['10005', '10008']);
  });

  it('LN : SON finds last names containing SON, ignoring case', () => {
    const expected = ['10003', '10004', '10006', '10008', '10010', '10011'];
    expect(col(run('LIST STU ID LN IF LN : SON'), 'ID')).toEqual(expected);
    expect(col(run('LIST STU ID LN IF LN : son'), 'ID')).toEqual(expected);
  });

  it('PG ; LN compares two fields row by row', () => {
    const out = run('LIST STU FN LN GR PG IF PG ; LN');
    expect(col(out, 'LN')).toEqual(['Davidson', 'Garcia', 'Peterson']);
    expect(out.diagnostics.some((d) => d.kind === 'info')).toBe(true); // LN is read as a field, not text
  });

  it('CU = 0 finds students with no counselor, and the inactive checkbox changes the count', () => {
    expect(col(run('LIST STU ID FN LN IF CU = 0'), 'ID')).toEqual(['10003', '10005', '10008']);
    expect(col(run('LIST STU ID FN LN IF CU = 0', { includeInactive: true }), 'ID')).toEqual(['10003', '10005', '10008', '10012', '10014']);
  });

  it('compares text case-insensitively', () => {
    expect(col(run('LIST STU ID IF LN = smith'), 'ID')).toEqual(['10013']);
    expect(col(run('LIST STU ID IF FN = "nia"'), 'ID')).toEqual(['10013']);
  });

  it('handles quoted text with spaces and curly quotes', () => {
    expect(col(run('LIST STU ID IF PG = "Joan Smith"'), 'ID')).toEqual(['10013']);
    expect(col(run('LIST STU ID LN PG IF PG : “Joan”'), 'ID')).toEqual(['10013']);
    expect(col(run('LIST STU ID LN PG IF PG : “Joan”', { includeInactive: true }), 'ID')).toEqual(['10012', '10013']);
  });

  it('tests for blank with " "', () => {
    expect(col(run('LIST STU ID IF MN = " "'), 'ID')).toEqual(['20001', '10003', '10007', '10010', '10013']);
    expect(col(run('LIST STU ID IF TG # " "', { includeInactive: true }), 'ID')).toEqual(['10012', '10014']);
    // inactive students are filtered out first, so the same query without the checkbox is empty
    expect(kinds(run('LIST STU ID IF TG # " "'))).toContain('empty');
  });

  it('never treats a number or date as blank', () => {
    expect(kinds(run('LIST STU ID IF GR = " "'))).toContain('empty');
    expect(run('LIST STU ID IF GR # " "').result!.rows).toHaveLength(13);
  });

  it('compares dates as dates, written MM/DD/YYYY', () => {
    expect(col(run('LIST STU ID IF BD > 12/31/2009'), 'ID')).toEqual(['10002', '20001', '10005', '10006', '10008', '10010']);
    expect(col(run('LIST STU ID IF BD = 12/05/2008'), 'ID')).toEqual(['10003']);
    expect(col(run('LIST STU ID IF BD >= 12/04/2008 AND BD <= 12/05/2008'), 'ID')).toEqual(['10001', '10003']);
  });

  it('applies AND before OR, and parentheses override', () => {
    expect(col(run('LIST STU ID IF GR = 9 OR GR = 12 AND SX = M'), 'ID')).toEqual(['10001', '10005', '10008', '10011']);
    expect(col(run('LIST STU ID IF ( GR = 9 OR GR = 12 ) AND SX = M'), 'ID')).toEqual(['10001', '10008', '10011']);
  });

  it('different conditions return different records from the same data', () => {
    const a = col(run('LIST STU ID IF GR = 11'), 'ID');
    const b = col(run('LIST STU ID IF GR = 12'), 'ID');
    expect(a).not.toEqual(b);
  });
});

describe('TOTAL', () => {
  it('counts by one field (TOTAL STU GR BY GR)', () => {
    const out = run('TOTAL STU GR BY GR');
    expect(codes(out)).toEqual(['Total Rcds', 'GR']);
    expect(table(out)).toEqual([
      ['2', '9'],
      ['4', '10'],
      ['3', '11'],
      ['4', '12'],
    ]);
  });

  it('counts by two fields (TOTAL STU CU GR BY CU GR)', () => {
    expect(table(run('TOTAL STU CU GR BY CU GR'))).toEqual([
      ['2', '0', '9'],
      ['1', '0', '12'],
      ['2', '11', '10'],
      ['1', '11', '11'],
      ['2', '11', '12'],
      ['1', '12', '10'],
      ['2', '12', '11'],
      ['1', '12', '12'],
      ['1', '21', '10'],
    ]);
  });

  it('totals students per teacher/counselor (Aeries example)', () => {
    expect(table(run('TOTAL STU CU BY CU'))).toEqual([
      ['3', '0'],
      ['5', '11'],
      ['4', '12'],
      ['1', '21'],
    ]);
  });

  it('applies IF before grouping, and supports reverse order', () => {
    expect(table(run('TOTAL STU GR BY GR DESC'))).toEqual([
      ['4', '12'],
      ['3', '11'],
      ['4', '10'],
      ['2', '9'],
    ]);
    expect(table(run('TOTAL STU GR BY GR IF SX = F'))).toEqual([
      ['1', '9'],
      ['2', '10'],
      ['2', '11'],
      ['2', '12'],
    ]);
  });

  it('TOTAL STU with no fields is one overall count, with or without IF', () => {
    const all = run('TOTAL STU');
    expect(codes(all)).toEqual(['Total Rcds']);
    expect(table(all)).toEqual([['13']]);
    expect(table(run('TOTAL STU IF GR = 12'))).toEqual([['4']]);
    expect(table(run('TOTAL STU', { includeInactive: true }))).toEqual([['15']]);
    expect(kinds(run('TOTAL STU IF GR = 13'))).toContain('empty');
  });

  it('rejects TOTAL without a matching BY', () => {
    for (const q of ['TOTAL STU GR', 'TOTAL STU CU GR BY GR CU', 'TOTAL STU GR BY GR CU', 'TOTAL STU BY GR']) {
      const out = run(q);
      expect(out.ok, q).toBe(false);
      expect(kinds(out), q).toEqual(['syntax']);
    }
  });
});

describe('special characters and date functions', () => {
  it('NM joins last and first name; STU.NM is the same', () => {
    const a = run('LIST STU NM GR IF GR = 12');
    const b = run('LIST STU STU.NM GR IF GR = 12');
    expect(col(a, 'NM')).toEqual(['Abbott, Allan', 'Carson, Dana', 'Garcia, Hana', 'Robinson, Lou']);
    expect(table(a)).toEqual(table(b));
  });

  it('MI shows the first letter of the middle name', () => {
    const out = run('LIST STU LN STU.MI IF GR = 12');
    expect(col(out, 'MI')).toEqual(['J', '', '', 'J']);
  });

  it('NM and MI cannot be used in TOTAL, after IF, or after BY', () => {
    for (const q of ['TOTAL STU NM BY NM', 'LIST STU ID IF NM = x', 'LIST STU ID IF MI = J', 'LIST STU ID BY NM', 'TOTAL STU MI BY MI']) {
      const out = run(q);
      expect(out.ok, q).toBe(false);
      expect(kinds(out), q).toEqual(['unsupported']);
    }
  });

  it('.DAY .MONTH .YEAR .YEARS split a date and count completed years from the fixed today', () => {
    const out = run('LIST STU ID BD BD.DAY BD.MONTH BD.YEAR BD.YEARS IF GR = 12');
    expect(codes(out)).toEqual(['ID', 'BD', 'BD.DAY', 'BD.MONTH', 'BD.YEAR', 'BD.YEARS']);
    expect(table(out)).toEqual([
      ['10001', '12/04/2008', '4', '12', '2008', '18'], // birthday was yesterday
      ['10003', '12/05/2008', '5', '12', '2008', '18'], // birthday is today
      ['10007', '05/30/2008', '30', '5', '2008', '18'],
      ['10011', '02/14/2008', '14', '2', '2008', '18'],
    ]);
  });

  it('.YEARS changes the day the birthday passes', () => {
    const out = run('LIST STU ID BD.YEARS IF GR = 10');
    expect(col(out, 'ID')).toEqual(['10002', '20001', '10006', '10010']);
    expect(col(out, 'BD.YEARS')).toEqual(['15', '16', '16', '16']); // 10002 turns 16 tomorrow
    expect(col(run('LIST STU ID BD.YEARS IF ID = 30005', { data: FIX_B }), 'BD.YEARS')).toEqual(['15']); // birthday today
  });

  it('allows date functions after IF, after BY and in TOTAL, and still rejects them on non-date fields', () => {
    const dec = run('LIST STU ID BD IF BD.MONTH = 12');
    expect(dec.ok).toBe(true);
    expect(dec.result!.rows.length).toBeGreaterThan(0);
    expect(dec.result!.rows.every((r) => r.cells[1].startsWith('12/'))).toBe(true);
    expect(run('LIST STU ID BD IF STU.BD.MONTH = 12').result!.rows.length).toBe(dec.result!.rows.length);
    expect(run('LIST STU ID BD.YEARS IF BD.YEARS > 15').ok).toBe(true);
    const by = run('LIST STU ID BD.MONTH BY BD.MONTH');
    const months = by.result!.rows.map((r) => Number(r.cells[1]));
    expect(months).toEqual([...months].sort((a, b) => a - b));
    expect(run('TOTAL STU BD.YEAR BY BD.YEAR').ok).toBe(true);
    const bad = run('LIST STU LN.YEARS');
    expect(bad.ok).toBe(false);
    expect(kinds(bad)).toEqual(['unsupported']);
  });
});

describe('diagnostics', () => {
  it('Invalid table code uses the documented Aeries wording', () => {
    const out = run('LIST STUU ID LN FN');
    expect(out.ok).toBe(false);
    expect(kinds(out)).toEqual(['invalid-table']);
    expect(out.diagnostics[0].message).toBe('Invalid table code');
    expect(out.diagnostics[0].wording).toBe('Aeries wording');
  });

  it('unknown field suggests a close code', () => {
    const out = run('LIST STU ID LM');
    expect(kinds(out)).toEqual(['unknown-field']);
    expect(out.diagnostics[0].detail).toContain('LN');
    expect(out.diagnostics[0].wording).toBe('Simulator wording');
  });

  it('missing comparison value and incomplete IF', () => {
    expect(kinds(run('LIST STU ID IF GR ='))).toEqual(['missing-value']);
    expect(kinds(run('LIST STU ID IF'))).toEqual(['missing-value']);
    expect(kinds(run('LIST STU ID IF GR'))).toEqual(['missing-value']);
    expect(kinds(run('LIST STU ID IF GR = 12 AND'))).toEqual(['missing-value']);
  });

  it('missing space between tokens', () => {
    const out = run('LIST STU ID IF GR=12');
    expect(kinds(out)).toEqual(['missing-space']);
    expect(out.diagnostics[0].detail).toContain('GR = 12');
    expect(kinds(run('LIST STU ID IF (GR = 12 )'))).toEqual(['missing-space']);
    expect(kinds(run('LIST STU ID IF PG = "Joan"Smith'))).toEqual(['missing-space']);
  });

  it('unsupported syntax', () => {
    expect(kinds(run('LIST STU ID LN?'))).toEqual(['unsupported']);
    expect(kinds(run('LIST STU ID \\ LN'))).toEqual(['unsupported']);
    expect(kinds(run('LIST STU ID BARCODE'))).toEqual(['unsupported']);
    expect(run('LIST STU (( GR + 1 ))').ok).toBe(true);
    expect(kinds(run('LIST STU ID BD?'))).toEqual(['unsupported']);
    expect(kinds(run('KEEP STU IF GR = 12'))).toEqual(['unsupported']);
    expect(kinds(run('LIST ATT DT'))).toEqual(['unsupported']);
    const change = run('CHANGE STU');
    expect(change.diagnostics[0].message).toBe('Not simulated in this lab.');
  });

  it('other syntax errors', () => {
    expect(kinds(run('SELECT * FROM STU'))).toEqual(['syntax']);
    expect(kinds(run('LIST STU ID IF ( GR = 12'))).toEqual(['syntax']);
    expect(kinds(run('LIST STU ID IF PG = "Joan'))).toEqual(['syntax']);
    expect(kinds(run('LIST STU ID GR = 12'))).toEqual(['syntax']);
    expect(kinds(run('LIST STU ID BY LN BY FN'))).toEqual(['syntax']);
    expect(kinds(run('LIST STU ID IF GR = 12 GR = 11'))).toEqual(['syntax']);
    expect(kinds(run(''))).toEqual(['syntax']);
  });

  it('bad values for number and date fields', () => {
    expect(kinds(run('LIST STU ID IF GR = abc'))).toEqual(['bad-value']);
    expect(kinds(run('LIST STU ID IF BD > 2009-01-01'))).toEqual(['bad-value']);
    expect(kinds(run('LIST STU ID IF BD > 02/30/2009'))).toEqual(['bad-value']);
  });

  it('a valid query with no matches is ok but reports the empty-result message', () => {
    const out = run('LIST STU ID IF GR = 13');
    expect(out.ok).toBe(true);
    expect(out.result!.rows).toHaveLength(0);
    expect(kinds(out)).toEqual(['empty']);
    expect(out.diagnostics[0].message).toBe('Your query does not return any data!');
  });

  it('a bare word that is a field code is treated as a field, with an info note', () => {
    const out = run('LIST STU ID SX IF SX = GN');
    expect(out.ok).toBe(true);
    expect(out.result!.rows).toHaveLength(13);
    expect(kinds(out)).toEqual(['info']);
  });

  it('is case-insensitive for commands and codes', () => {
    expect(col(run('list stu id ln if gr = 12'), 'ID')).toEqual(['10001', '10003', '10007', '10011']);
  });
});

describe('same engine, second data set', () => {
  it('matches hand-worked expectations on FIX_B', () => {
    expect(col(run('LIST STU ID IF GR = 12', { data: FIX_B }), 'ID')).toEqual(['30002', '30007', '30003']);
    expect(col(run('LIST STU ID IF LN : SON', { data: FIX_B }), 'ID')).toEqual(['30004', '30008']);
    expect(col(run('LIST STU ID IF LN : SO', { data: FIX_B }), 'ID')).toEqual(['30004', '30008', '30001']);
    expect(col(run('LIST STU ID IF CU = 0', { data: FIX_B }), 'ID')).toEqual(['30002', '30004', '30008']);
    expect(col(run('LIST STU ID IF CU < 11', { data: FIX_B }), 'ID')).toEqual(['30002', '30007', '30004', '30005', '30008', '30003', '30001', '30006']);
    expect(table(run('TOTAL STU GR BY GR', { data: FIX_B }))).toEqual([
      ['1', '9'],
      ['2', '10'],
      ['3', '11'],
      ['3', '12'],
    ]);
  });
});
