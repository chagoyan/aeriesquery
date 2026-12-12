import { BASES, lookupField, relatedAfter, SIMULATED_TABLES } from './schema';
import type { TableCode } from './types';
import { tokenize } from './tokenizer';

export type InsertKind = 'command' | 'table' | 'field' | 'by' | 'reverse' | 'if' | 'conj' | 'paren' | 'comparison' | 'datefn' | 'math';

export interface InsertResult {
  text: string;
  caret: number;
  hint?: string;
}

/**
 * Clause-aware click insertion. A click never reorders existing text. Each token goes
 * where it belongs: fields clicked in the field list stay in the field list, fields
 * clicked while the caret is in the IF clause go into the condition, and so on.
 * Typed and clicked queries end up as the same plain text and run through the same engine.
 */
export function insertToken(text: string, caret: number, kind: InsertKind, token: string): InsertResult {
  const toks = tokenize(text).tokens;
  const up = toks.map((t) => (t.quoted ? '"' : t.text.toUpperCase()));
  const byIdx = up.indexOf('BY');
  const ifIdx = up.indexOf('IF');
  const hasTable = toks.length >= 2;

  // Related tables after the first table move the start of the field list by one token each.
  let fieldsStart = 2;
  while (fieldsStart < toks.length && up[fieldsStart] !== up[1] && SIMULATED_TABLES.includes(up[fieldsStart] as never)) fieldsStart++;
  let fieldsEnd = toks.length;
  for (let i = fieldsStart; i < toks.length; i++) {
    if (up[i] === 'BY' || up[i] === 'IF') {
      fieldsEnd = i;
      break;
    }
  }
  // Tokens that start before the caret stay before the inserted token.
  const ci = toks.filter((t) => t.start < caret).length;
  const region = (idx: number): 'fields' | 'by' | 'if' => {
    if (ifIdx >= 0 && idx > ifIdx) return 'if';
    if (byIdx >= 0 && idx > byIdx) return 'by';
    return 'fields';
  };

  const put = (idx: number, str: string): InsertResult => {
    const offset = idx >= toks.length ? text.length : toks[idx].start;
    const lead = offset > 0 && !/\s/.test(text[offset - 1]) ? ' ' : '';
    const next = text.slice(0, offset) + lead + str + ' ' + text.slice(offset);
    return { text: next, caret: offset + lead.length + str.length + 1 };
  };
  const hint = (h: string): InsertResult => ({ text, caret, hint: h });

  switch (kind) {
    case 'command': {
      if (toks.length === 0) return put(0, token);
      if (up[0] === 'LIST' || up[0] === 'TOTAL' || up[0] === 'KEEP' || up[0] === 'SKIP') {
        const first = toks[0];
        const next = text.slice(0, first.start) + token + text.slice(first.end);
        const delta = token.length - (first.end - first.start);
        return { text: next, caret: caret >= first.end ? caret + delta : caret };
      }
      return put(0, token);
    }
    case 'table': {
      if (toks.length === 0) return hint('Choose a command first.');
      if (toks.length === 1) {
        if (!BASES.includes(token as TableCode)) return hint(`A path starts with ${BASES.join(', ')}. Related tables follow it.`);
        return put(1, token);
      }
      if (!BASES.includes(up[1] as TableCode)) return hint(`A path starts with ${BASES.join(', ')}.`);
      if (token === up[1]) return hint(`${token} is the first table. Related tables follow it.`);
      const path = [up[1], ...up.slice(2, fieldsStart)] as TableCode[];
      if (path.includes(token as TableCode)) return hint(`${token} is already in the table path.`);
      const after = relatedAfter(path);
      if (!after.includes(token as TableCode)) {
        const tables = path.length <= 1 ? path.join('') : `${path.slice(0, -1).join(', ')} or ${path[path.length - 1]}`;
        return hint(`${token} does not relate to ${tables}. After ${path.join(' ')} you can add: ${after.join(', ') || 'nothing more'}.`);
      }
      const r = put(fieldsStart, token);
      return toks.length > fieldsStart && up[fieldsStart] !== 'BY' && up[fieldsStart] !== 'IF'
        ? { ...r, hint: 'Fields in a multi-table query need their table in front, like STU.LN.' }
        : r;
    }
    case 'field': {
      if (!hasTable) return hint('Choose a command and a table first.');
      const idx = ci < fieldsStart ? fieldsEnd : ci;
      return put(idx, token);
    }
    case 'math': {
      if (!hasTable) return hint('Choose a command and a table first.');
      const idx = ci < fieldsStart || region(ci) !== 'fields' ? fieldsEnd : ci;
      return put(idx, token);
    }
    case 'datefn': {
      if (!hasTable) return hint('Choose a command and a table first.');
      if (token === '?') {
        // Adds ? to the last field in the list, if it has a description list and is not already described.
        // A field inside (( math )) never takes ?.
        let mathDepth = 0;
        let last = -1;
        for (let i = fieldsStart; i < fieldsEnd; i++) {
          if (up[i] === '((') mathDepth++;
          else if (up[i] === '))') mathDepth = Math.max(0, mathDepth - 1);
          else if (mathDepth === 0 && /^[A-Z]/.test(up[i])) last = i;
        }
        if (last >= 0 && up[last].endsWith('?')) return hint(`${up[last]} already shows descriptions.`);
        if (last >= 0) {
          const m = /^(?:([A-Z]{3,4})\.)?([A-Z0-9]+)$/.exec(up[last]);
          if (m && lookupField((m[1] ?? up[1]) as TableCode, m[2])?.describe) {
            const next = text.slice(0, toks[last].end) + '?' + text.slice(toks[last].end);
            return { text: next, caret: caret > toks[last].end ? caret + 1 : caret };
          }
          return hint(`${up[last]} has no description list. ? goes right after a code field, like ATT.AL or CSE.DI: add one last, then click ?.`);
        }
        return hint('Add a code field (like ATT.AL or CSE.DI) to the field list first, then click ?.');
      }
      let base: string | null = null;
      for (let i = fieldsStart; i < fieldsEnd; i++) {
        const m = /^(?:([A-Z]{3,4})\.)?([A-Z0-9]+)$/.exec(up[i]);
        if (!m) continue;
        const tb = (m[1] ?? up[1]) as TableCode;
        if (lookupField(tb, m[2])?.type === 'date') base = up[i];
      }
      if (!base) return hint(`${token} works on a date field. Add BD (or another date field such as ATT.DT, CSE.ED or FOF.SD) to the field list first.`);
      return put(fieldsEnd, `${base}${token}`);
    }
    case 'by': {
      if (!hasTable) return hint('Choose a command and a table first.');
      if (byIdx >= 0) return hint('BY is already in the query.');
      return put(ifIdx >= 0 ? ifIdx : toks.length, 'BY');
    }
    case 'reverse': {
      if (byIdx < 0) return hint('Add BY and a sort field first, then ^ to reverse it.');
      return put(ifIdx >= 0 ? ifIdx : toks.length, '^');
    }
    case 'if': {
      if (!hasTable) return hint('Choose a command and a table first.');
      if (ifIdx >= 0) return hint('IF is already in the query.');
      return put(toks.length, 'IF');
    }
    case 'conj':
    case 'paren':
    case 'comparison': {
      if (ifIdx < 0) return hint('Add IF first. Conditions go after IF.');
      return put(region(ci) === 'if' ? ci : toks.length, token);
    }
  }
}
