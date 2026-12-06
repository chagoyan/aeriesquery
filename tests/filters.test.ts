import { describe, expect, it } from 'vitest';
import { runQuery } from '../src/engine/evaluator';
import { runKeepSkip, visibleSet } from '../src/engine/filters';
import type { FilterEntry } from '../src/engine/filters';
import { insertToken } from '../src/engine/insert';
import { nextStep } from '../src/engine/nextStep';
import { BUNDLE_A, TODAY } from './fixtures';

// Hand-computed from FIX_A. Active students by last/first name:
//  Abbott Allan 10001 gr12 cu11 | Abbott Beth 10002 gr10 cu11 | Abbott Cal 20001 (school 200) gr10 cu21 | Carson Dana 10003 gr12 cu0
//  Davidson Eli 10004 gr11 cu12 | Edwards Fay 10005 gr9 cu0 | Garcia Hana 10007 gr12 cu11 | Johnson Gus 10006 gr10 cu12
//  Nelson Ian 10008 gr9 cu0 | Owens Jo 10009 gr11 cu12 | Peterson Kim 10010 gr10 cu11 | Robinson Lou 10011 gr12 cu12 | Smith Nia 10013 gr11 cu11
//  Inactive: Smith Max 10012 (gr9) and Zhang Omar 10014 (gr12).
const all = BUNDLE_A.students;
const base = { today: TODAY, data: all, grades: BUNDLE_A.grades, att: BUNDLE_A.att };

let nextId = 1;
function apply(filters: FilterEntry[], text: string, includeInactive = false) {
  const restrict = visibleSet(all, filters);
  const fr = runKeepSkip(text, { ...base, includeInactive, restrict });
  const next = fr.entry ? [...filters, { ...fr.entry, id: nextId++ }] : filters;
  return { fr, filters: next };
}
function ids(filters: FilterEntry[], q = 'LIST STU ID', includeInactive = false): string[] {
  const out = runQuery(q, { ...base, includeInactive, restrict: visibleSet(all, filters) });
  expect(out.ok, JSON.stringify(out.diagnostics)).toBe(true);
  return out.result!.rows.map((r) => r.cells[0]);
}
const previewIds = (fr: { result?: { rows: { cells: string[] }[]; columns: { code: string }[] } }) => {
  const i = fr.result!.columns.findIndex((c) => c.code === 'ID');
  return fr.result!.rows.map((r) => r.cells[i]);
};

describe('KEEP and SKIP preview', () => {
  it('KEEP shows the retained matching students; the ID list is in last/first order', () => {
    const { fr } = apply([], 'KEEP STU IF GR = 12');
    expect(fr.ok).toBe(true);
    expect(previewIds(fr)).toEqual(['10001', '10003', '10007', '10011']);
  });
  it('the inactive box decides whether inactive matches are previewed', () => {
    expect(previewIds(apply([], 'KEEP STU IF GR = 12', true).fr)).toEqual(['10001', '10003', '10007', '10011', '10014']);
  });
  it('SKIP shows the excluded matching students', () => {
    const { fr } = apply([], 'SKIP STU IF CU = 0');
    expect(previewIds(fr)).toEqual(['10003', '10005', '10008']);
  });
  it('a statement that matches nobody is not added, and says so', () => {
    const { fr, filters } = apply([], 'KEEP STU IF GR = 8');
    expect(fr.ok).toBe(true);
    expect(fr.entry).toBeUndefined();
    expect(filters).toHaveLength(0);
    expect(fr.diagnostics.some((d) => d.message === 'Your query does not return any data!')).toBe(true);
  });
});

describe('filters stack, and later queries see only the students still in view', () => {
  it('KEEP then SKIP', () => {
    let f: FilterEntry[] = [];
    f = apply(f, 'KEEP STU IF GR = 12').filters;
    expect(ids(f)).toEqual(['10001', '10003', '10007', '10011']);
    const second = apply(f, 'SKIP STU IF CU = 0');
    expect(previewIds(second.fr)).toEqual(['10003']); // only matches among the students still in view
    f = second.filters;
    expect(ids(f)).toEqual(['10001', '10007', '10011']);
  });
  it('KEEP then KEEP is an intersection', () => {
    let f: FilterEntry[] = [];
    f = apply(f, 'KEEP STU IF GR = 12').filters;
    f = apply(f, 'KEEP STU IF CU = 11').filters;
    expect(ids(f)).toEqual(['10001', '10007']);
  });
  it('SKIP alone removes its matches from every later query', () => {
    const f = apply([], 'SKIP STU IF GR = 12').filters;
    expect(ids(f)).toHaveLength(9); // 13 active students minus 4
    expect(ids(f)).not.toContain('10001');
  });
  it('TOTAL and two-table queries apply the filters to the STU side', () => {
    const f = apply(apply([], 'KEEP STU IF GR = 12').filters, 'SKIP STU IF CU = 0').filters;
    expect(ids(f, 'TOTAL STU')).toEqual(['3']);
    // Of Allan, Hana and Lou, only Allan has grade records (2 of them).
    expect(ids(f, 'LIST STU GRD STU.ID')).toEqual(['10001', '10001']);
    expect(ids(f, 'TOTAL STU ATT IF ATT.AL = U')).toEqual(['1']); // Allan's single U
  });
  it('the school + student number key keeps school 200 separate from school 100', () => {
    const f = apply([], 'KEEP STU IF ID = 20001').filters;
    expect(ids(f)).toEqual(['20001']);
    expect(ids(f, 'LIST STU GRD STU.ID GRD.PD')).toEqual(['20001', '20001']);
  });
  it('inactive students stay hidden from later queries unless the box is ticked, even if kept', () => {
    const f = apply([], 'KEEP STU IF GR = 12', true).filters;
    expect(ids(f)).toEqual(['10001', '10003', '10007', '10011']);
    expect(ids(f, 'LIST STU ID', true)).toEqual(['10001', '10003', '10007', '10011', '10014']);
  });
});

describe('undo and reset', () => {
  it('undo removes only the newest filter', () => {
    let f: FilterEntry[] = [];
    f = apply(f, 'KEEP STU IF GR = 12').filters;
    const afterFirst = ids(f);
    f = apply(f, 'SKIP STU IF CU = 0').filters;
    expect(ids(f)).toHaveLength(3);
    f = f.slice(0, -1);
    expect(ids(f)).toEqual(afterFirst);
    expect(f).toHaveLength(1);
  });
  it('reset clears every filter and everyone is back', () => {
    expect(visibleSet(all, [])).toBeNull();
    expect(ids([])).toHaveLength(13);
  });
  it('history is oldest first', () => {
    let f: FilterEntry[] = [];
    f = apply(f, 'KEEP STU IF GR = 12').filters;
    f = apply(f, 'SKIP STU IF CU = 0').filters;
    expect(f.map((x) => x.kind)).toEqual(['KEEP', 'SKIP']);
  });
});

describe('Kept from results', () => {
  it('a LIST result row carries its student key, and a KEEP built from those keys matches the query', () => {
    const out = runQuery('LIST STU ID IF GR = 11', { ...base, includeInactive: false });
    const keys = out.result!.rows.map((r) => r.key as string);
    const f: FilterEntry[] = [{ id: 1, kind: 'KEEP', origin: 'results', label: 'LIST STU ID IF GR = 11', keys }];
    expect(ids(f)).toEqual(['10004', '10009', '10013']);
  });
});

describe('syntax rules', () => {
  const err = (q: string) => runKeepSkip(q, { ...base, includeInactive: false, restrict: null }).diagnostics.find((d) => d.severity === 'error');
  it('rejects fields, BY, a missing IF, and related tables', () => {
    expect(err('KEEP STU LN IF GR = 12')?.message).toMatch(/no fields and no BY/);
    expect(err('KEEP STU BY LN IF GR = 12')?.message).toMatch(/no fields and no BY/);
    expect(err('KEEP STU')?.message).toMatch(/needs an IF condition/);
    expect(err('SKIP STU GRD IF GRD.M1 = F')?.message).toMatch(/STU only/);
    expect(err('KEEP GRD IF GRD.M1 = F')?.message).toMatch(/Start the table path with STU/);
  });
  it('reuses the normal condition errors', () => {
    expect(err('KEEP STU IF GR')?.kind).toBe('missing-value');
    expect(err('KEEP STU IF XX = 1')?.kind).toBe('unknown-field');
  });
  it('CHANGE says it is not simulated', () => {
    expect(runQuery('CHANGE STU IF GR = 12', { ...base, includeInactive: false }).diagnostics[0].message).toBe('Not simulated in this lab.');
  });
  it('runQuery never runs a KEEP or SKIP; it points to the practice mode', () => {
    const out = runQuery('KEEP STU IF GR = 12', { ...base, includeInactive: false });
    expect(out.ok).toBe(false);
    expect(out.diagnostics[out.diagnostics.length - 1]?.message).toMatch(/practice mode/);
  });
});

describe('click and status-line behavior for KEEP and SKIP', () => {
  it('the command click replaces LIST with KEEP, and the status line says to go to IF', () => {
    expect(insertToken('LIST STU ', 9, 'command', 'KEEP').text).toBe('KEEP STU ');
    expect(nextStep('KEEP STU ', 9).message).toMatch(/goes straight to IF/);
    expect(nextStep('KEEP STU IF GR ', 15).message).toBe('Enter a comparison symbol');
  });
});
