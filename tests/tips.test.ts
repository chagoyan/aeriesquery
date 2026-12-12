import { describe, expect, it } from 'vitest';
import { bundleOptions, runQuery } from '../src/engine/evaluator';
import { ALL_EXAMPLES } from '../src/ui/tips';
import { EXERCISES } from '../src/exercises/exercises';
import { PRACTICE } from '../src/data/bundles';
import { TODAY } from './fixtures';

describe('help-tip examples', () => {
  for (const q of ALL_EXAMPLES) {
    it(`runs on the practice data and returns rows: ${q}`, () => {
      const b = PRACTICE;
      const out = runQuery(q, bundleOptions(b, false, TODAY));
      expect(out.diagnostics.filter((d) => d.severity !== 'info')).toEqual([]);
      expect(out.result!.rows.length).toBeGreaterThan(0);
    });
  }
});

describe('exercise examples', () => {
  for (const e of EXERCISES.filter((x) => x.example)) {
    it(`exercise ${e.id} example runs and is not a step solution`, () => {
      const b = PRACTICE;
      const out = runQuery(e.example!.query, bundleOptions(b, false, TODAY));
      expect(out.diagnostics.filter((d) => d.severity !== 'info')).toEqual([]);
      expect(out.result!.rows.length).toBeGreaterThan(0);
      for (const st of e.steps) if (st.solution) expect(st.solution.replace(/\s+/g, ' ')).not.toBe(e.example!.query);
    });
  }
});
