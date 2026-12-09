import { describe, expect, it } from 'vitest';
import { nextStep } from '../src/engine/nextStep';
import { insertToken } from '../src/engine/insert';
import { gridView, filterRows, nextSortState, paginate, PAGE_SIZE, sortRows } from '../src/engine/grid';
import { runQuery } from '../src/engine/evaluator';
import { tokenize } from '../src/engine/tokenizer';
import type { ResultRow, ResultSet } from '../src/engine/types';
import { FIX_A, TODAY } from './fixtures';

const step = (t: string, caret = t.length) => nextStep(t, caret);

describe('tokenizer', () => {
  it('keeps quoted text together and normalizes curly quotes', () => {
    const t = tokenize('LIST STU IF PG = “Joan Smith”').tokens.map((x) => x.text);
    expect(t).toEqual(['LIST', 'STU', 'IF', 'PG', '=', '"Joan Smith"']);
  });
});

describe('next valid step', () => {
  it('uses documented Aeries wording for the first three states', () => {
    expect(step('')).toMatchObject({ message: 'Enter Command', wording: 'Aeries wording', highlight: ['commands'] });
    expect(step('LIST ')).toMatchObject({ message: 'Enter table code', wording: 'Aeries wording', highlight: ['tables'] });
    expect(step('LIST STU ')).toMatchObject({
      message: 'Enter related table code, or field code(s), or BY, or IF or RUN QUERY',
      wording: 'Aeries wording',
    });
    expect(step('LIST STU ID ')).toMatchObject({
      message: 'Enter more field code(s), or BY, or IF or RUN QUERY',
      wording: 'Aeries wording',
    });
  });

  it('labels every other state as simulator wording', () => {
    expect(step('LIST STU ID BY ')).toMatchObject({ message: 'Enter sort field code(s)', wording: 'Simulator wording' });
    expect(step('LIST STU ID BY LN ').wording).toBe('Simulator wording');
    expect(step('LIST STU ID IF ')).toMatchObject({ message: 'Enter field code', wording: 'Simulator wording' });
    expect(step('LIST STU ID IF GR ')).toMatchObject({ message: 'Enter a comparison symbol', highlight: ['comparison'] });
    expect(step('LIST STU ID IF GR = ').message).toBe('Type a value, or click a field code to compare with');
    expect(step('LIST STU ID IF GR = 12 ')).toMatchObject({ message: 'Enter AND, OR, or RUN QUERY', highlight: ['filter'] });
    expect(step('LIST STU ID IF GR = 12 AND ').message).toBe('Enter field code');
    expect(step('LIST STU ID IF ( GR = 12 ) ').message).toBe('Enter AND, OR, or RUN QUERY');
  });

  it('ignores a half-typed token and looks only at text before the caret', () => {
    expect(step('LIST S').message).toBe('Enter table code');
    expect(step('LIST STU ID IF GR = 12', 12).message).toBe('Enter more field code(s), or BY, or IF or RUN QUERY');
    expect(step('SELECT ').message).toBe('Start with LIST or TOTAL');
  });
});

describe('clause-aware click insertion', () => {
  it('builds a query clause by clause', () => {
    let r = insertToken('', 0, 'command', 'LIST');
    expect(r.text).toBe('LIST ');
    r = insertToken(r.text, r.caret, 'table', 'STU');
    expect(r.text).toBe('LIST STU ');
    r = insertToken(r.text, r.caret, 'field', 'ID');
    r = insertToken(r.text, r.caret, 'field', 'LN');
    r = insertToken(r.text, r.caret, 'by', 'BY');
    r = insertToken(r.text, r.caret, 'field', 'LN');
    r = insertToken(r.text, r.caret, 'reverse', '^');
    r = insertToken(r.text, r.caret, 'if', 'IF');
    r = insertToken(r.text, r.caret, 'field', 'GR');
    r = insertToken(r.text, r.caret, 'comparison', '=');
    expect(r.text).toBe('LIST STU ID LN BY LN ^ IF GR = ');
    expect(r.caret).toBe(r.text.length);
  });

  it('keeps a field clicked in the field list inside the field list', () => {
    const text = 'LIST STU ID IF GR = 12 ';
    const r = insertToken(text, 12, 'field', 'LN'); // caret just after "ID "
    expect(r.text).toBe('LIST STU ID LN IF GR = 12 ');
  });

  it('puts a field clicked while the caret is in the IF clause into the condition', () => {
    const text = 'LIST STU ID IF GR = 12 AND ';
    const r = insertToken(text, text.length, 'field', 'SX');
    expect(r.text).toBe('LIST STU ID IF GR = 12 AND SX ');
  });

  it('with the caret before the field list, appends to the field list instead of reordering', () => {
    const r = insertToken('LIST STU ID IF GR = 12 ', 0, 'field', 'LN');
    expect(r.text).toBe('LIST STU ID LN IF GR = 12 ');
  });

  it('inserts BY before an existing IF without touching other text', () => {
    const r = insertToken('LIST STU ID IF GR = 12 ', 23, 'by', 'BY');
    expect(r.text).toBe('LIST STU ID BY IF GR = 12 ');
  });

  it('adds a space when the previous token has none after it', () => {
    const r = insertToken('LIST STU ID', 11, 'field', 'LN');
    expect(r.text).toBe('LIST STU ID LN ');
  });

  it('replaces the command when one is already there', () => {
    const r = insertToken('LIST STU ID ', 12, 'command', 'TOTAL');
    expect(r.text).toBe('TOTAL STU ID ');
  });

  it('adds AND/OR/parentheses at the end when the caret is outside the IF clause', () => {
    const r = insertToken('LIST STU ID IF GR = 12', 0, 'conj', 'AND');
    expect(r.text).toBe('LIST STU ID IF GR = 12 AND ');
  });

  it('shows a hint and leaves the text alone when a click does not fit', () => {
    expect(insertToken('', 0, 'field', 'LN')).toMatchObject({ text: '', hint: 'Choose a command and a table first.' });
    expect(insertToken('LIST STU ID BY LN ', 18, 'by', 'BY').hint).toBe('BY is already in the query.');
    expect(insertToken('LIST STU ID ', 12, 'conj', 'AND').hint).toBe('Add IF first. Conditions go after IF.');
    expect(insertToken('LIST STU ID ', 12, 'reverse', '^').hint).toContain('Add BY');
  });

  it('adds a date function as a new field using the date field already listed', () => {
    const r = insertToken('LIST STU ID BD ', 15, 'datefn', '.YEARS');
    expect(r.text).toBe('LIST STU ID BD BD.YEARS ');
    expect(insertToken('LIST STU ID LN ', 15, 'datefn', '.YEARS').hint).toContain('Add BD');
  });

  it('a click-built query gives the same result as the same query typed', () => {
    let r = insertToken('', 0, 'command', 'LIST');
    r = insertToken(r.text, r.caret, 'table', 'STU');
    r = insertToken(r.text, r.caret, 'field', 'ID');
    r = insertToken(r.text, r.caret, 'field', 'LN');
    r = insertToken(r.text, r.caret, 'if', 'IF');
    r = insertToken(r.text, r.caret, 'field', 'GR');
    r = insertToken(r.text, r.caret, 'comparison', '=');
    const clicked = r.text + '12';
    const opts = { includeInactive: false, today: TODAY, data: FIX_A };
    expect(runQuery(clicked, opts)).toEqual(runQuery('LIST STU ID LN IF GR = 12', opts));
    expect(runQuery(clicked, opts).result!.rows).toHaveLength(4);
  });
});

function fakeResult(n: number): ResultSet {
  const rows: ResultRow[] = Array.from({ length: n }, (_, i) => ({ cells: [String(i + 1), i % 2 ? 'odd' : 'even'], sortKeys: [i + 1, i % 2 ? 'odd' : 'even'] }));
  return {
    command: 'LIST',
    includeInactive: false,
    columns: [
      { code: 'N', description: 'n', heading: 'n', type: 'number' },
      { code: 'P', description: 'p', heading: 'p', type: 'text' },
    ],
    rows,
  };
}

describe('result grid helpers', () => {
  it('header click cycles ascending, descending, then no sort', () => {
    let s = nextSortState({ col: null, dir: null }, 1);
    expect(s).toEqual({ col: 1, dir: 'asc' });
    s = nextSortState(s, 1);
    expect(s).toEqual({ col: 1, dir: 'desc' });
    s = nextSortState(s, 1);
    expect(s).toEqual({ col: null, dir: null });
    expect(nextSortState({ col: 1, dir: 'desc' }, 0)).toEqual({ col: 0, dir: 'asc' });
  });

  it('sorts numbers numerically and leaves the engine rows untouched', () => {
    const r = fakeResult(12);
    const before = r.rows.map((x) => x.cells[0]);
    const sorted = sortRows(r.rows, { col: 0, dir: 'desc' });
    expect(sorted[0].cells[0]).toBe('12');
    expect(sorted[11].cells[0]).toBe('1');
    expect(r.rows.map((x) => x.cells[0])).toEqual(before);
  });

  it('column filter narrows rows and an empty filter restores them', () => {
    const r = fakeResult(10);
    expect(filterRows(r.rows, { 1: 'odd' })).toHaveLength(5);
    expect(filterRows(r.rows, { 1: ' ' })).toHaveLength(10);
    expect(filterRows(r.rows, { 0: '1' }).map((x) => x.cells[0])).toEqual(['1', '10']);
  });

  it('pages at 400 records: a 401-row result is a 400-row page and a 1-row page', () => {
    expect(PAGE_SIZE).toBe(400);
    const r = fakeResult(401);
    const p1 = paginate(r.rows, 1);
    const p2 = paginate(r.rows, 2);
    expect(p1.pages).toBe(2);
    expect(p1.rows).toHaveLength(400);
    expect(p2.rows).toHaveLength(1);
    expect(paginate(r.rows, 99).page).toBe(2);
    expect(gridView(r, { col: null, dir: null }, {}, 2)).toMatchObject({ total: 401, matching: 401, pages: 2, page: 2 });
  });
});
