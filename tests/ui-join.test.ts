import { describe, expect, it } from 'vitest';
import { insertToken } from '../src/engine/insert';
import { nextStep } from '../src/engine/nextStep';

const end = (t: string) => t.length;

describe('click insertion with a related table', () => {
  it('adds GRD right after STU, then any table related to STU or GRD; an unrelated table is refused with a hint', () => {
    const a = insertToken('LIST STU ', end('LIST STU '), 'table', 'GRD');
    expect(a.text).toBe('LIST STU GRD ');
    expect(insertToken(a.text, end(a.text), 'table', 'ATT').text).toBe('LIST STU GRD ATT ');
    expect(insertToken(a.text, end(a.text), 'table', 'MST').text).toBe('LIST STU GRD MST ');
    const b = insertToken(a.text, end(a.text), 'table', 'FAP');
    expect(b.text).toBe(a.text);
    expect(b.hint).toMatch(/FAP does not relate to STU or GRD/);
  });
  it('a related table clicked first is refused with a hint, while MST, CRS, TCH and STU can start a path', () => {
    const r = insertToken('LIST ', 5, 'table', 'GRD');
    expect(r.text).toBe('LIST ');
    expect(r.hint).toMatch(/starts with STU, MST, CRS, TCH/);
    for (const t of ['STU', 'MST', 'CRS', 'TCH']) expect(insertToken('LIST ', 5, 'table', t).text).toBe(`LIST ${t} `);
  });
  it('fields go after the related table, even when the caret sits before it', () => {
    const t = 'LIST STU GRD ';
    const r = insertToken(t, 9, 'field', 'STU.LN'); // caret right after STU
    expect(r.text).toBe('LIST STU GRD STU.LN ');
  });
  it('adding the related table after fields warns that fields need their table', () => {
    const r = insertToken('LIST STU LN ', 12, 'table', 'GRD');
    expect(r.text).toBe('LIST STU GRD LN ');
    expect(r.hint).toMatch(/table in front/);
  });
  it('date functions find BD or ATT.DT in the field list', () => {
    expect(insertToken('LIST STU ATT STU.LN ATT.DT ', 27, 'datefn', '.MONTH').text).toBe('LIST STU ATT STU.LN ATT.DT ATT.DT.MONTH ');
    expect(insertToken('LIST STU ATT STU.LN ', 20, 'datefn', '.MONTH').hint).toMatch(/ATT\.DT/);
  });
});

describe('next-step line with a related table', () => {
  it('after the related table asks for qualified fields (simulator wording)', () => {
    const s = nextStep('LIST STU GRD ', 13);
    expect(s.message).toMatch(/with their table/);
    expect(s.wording).toBe('Simulator wording');
  });
  it('after STU still uses the documented Aeries wording', () => {
    const s = nextStep('LIST STU ', 9);
    expect(s.message).toBe('Enter related table code, or field code(s), or BY, or IF or RUN QUERY');
    expect(s.wording).toBe('Aeries wording');
  });
  it('after a field it uses the documented wording again', () => {
    expect(nextStep('LIST STU GRD STU.LN ', 20).message).toBe('Enter more field code(s), or BY, or IF or RUN QUERY');
  });
});
