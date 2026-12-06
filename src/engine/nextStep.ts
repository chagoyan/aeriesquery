import { SIMULATED_TABLES } from './schema';
import { tokenize } from './tokenizer';

export type PanelId = 'commands' | 'tables' | 'fields' | 'sort' | 'filter' | 'comparison' | 'special';

export interface NextStep {
  message: string;
  /** Aeries wording only where a screenshot or article documents it. */
  wording: 'Aeries wording' | 'Simulator wording';
  highlight: PanelId[];
}

/**
 * Derives the next valid step from the text before the caret, like the status line
 * above the Aeries query box. The wording for the first three states is documented
 * (Beginning Query article and Query screenshots); every other state is simulator wording.
 */
export function nextStep(text: string, caret: number): NextStep {
  const prefix = text.slice(0, caret);
  const tk = tokenize(prefix);
  if (tk.unterminatedAt !== undefined) {
    return { message: 'Finish the quoted value with a closing "', wording: 'Simulator wording', highlight: [] };
  }
  let tokens = tk.tokens;
  const typingPartial = prefix.length > 0 && !/\s$/.test(prefix);
  if (typingPartial && tokens.length > 0) tokens = tokens.slice(0, -1);
  const up = tokens.map((t) => (t.quoted ? '"' : t.text.toUpperCase()));

  if (tokens.length === 0) {
    return { message: 'Enter Command', wording: 'Aeries wording', highlight: ['commands'] };
  }
  if (up[0] !== 'LIST' && up[0] !== 'TOTAL' && up[0] !== 'KEEP' && up[0] !== 'SKIP') {
    return { message: 'Start with LIST or TOTAL', wording: 'Simulator wording', highlight: ['commands'] };
  }
  if (tokens.length === 1) {
    return { message: 'Enter table code', wording: 'Aeries wording', highlight: ['tables'] };
  }

  if ((up[0] === 'KEEP' || up[0] === 'SKIP') && (tokens.length === 2 || (tokens.length > 2 && up[2] !== 'IF'))) {
    return { message: `${up[0]} goes straight to IF: ${up[0]} STU IF condition`, wording: 'Simulator wording', highlight: ['filter'] };
  }
  let i = 2;
  while (i < tokens.length && SIMULATED_TABLES.includes(up[i] as never) && up[i] !== 'STU') i++;
  const join = i > 2;
  let fields = 0;
  while (i < tokens.length && up[i] !== 'BY' && up[i] !== 'IF') {
    fields++;
    i++;
  }
  if (i >= tokens.length) {
    if (fields === 0 && join) {
      return {
        message: 'Enter related table code, or field code(s) with their table, like STU.LN, or BY, or IF or RUN QUERY',
        wording: 'Simulator wording',
        highlight: ['fields', 'tables', 'sort', 'filter'],
      };
    }
    if (fields === 0) {
      return {
        message: 'Enter related table code, or field code(s), or BY, or IF or RUN QUERY',
        wording: 'Aeries wording',
        highlight: ['fields', 'tables', 'sort', 'filter'],
      };
    }
    return {
      message: 'Enter more field code(s), or BY, or IF or RUN QUERY',
      wording: 'Aeries wording',
      highlight: ['fields', 'sort', 'filter'],
    };
  }

  if (up[i] === 'BY') {
    i++;
    let keys = 0;
    while (i < tokens.length && up[i] !== 'IF') {
      if (up[i] !== 'DESC' && up[i] !== 'REV' && up[i] !== '^') keys++;
      i++;
    }
    if (i >= tokens.length) {
      if (keys === 0) {
        return { message: 'Enter sort field code(s)', wording: 'Simulator wording', highlight: ['fields'] };
      }
      return {
        message: 'Enter more sort fields, ^ to reverse, or IF or RUN QUERY',
        wording: 'Simulator wording',
        highlight: ['fields', 'sort', 'filter'],
      };
    }
  }

  // Inside the IF clause. up[i] === 'IF'.
  let state: 'field' | 'op' | 'value' | 'after' = 'field';
  for (let j = i + 1; j < tokens.length; j++) {
    const t = up[j];
    if (state === 'field') {
      if (t === '(') continue;
      state = 'op';
    } else if (state === 'op') {
      state = 'value';
    } else if (state === 'value') {
      state = 'after';
    } else if (state === 'after') {
      if (t === ')') continue;
      if (t === 'AND' || t === 'OR') state = 'field';
    }
  }
  switch (state) {
    case 'field':
      return { message: 'Enter field code', wording: 'Simulator wording', highlight: ['fields', 'filter'] };
    case 'op':
      return { message: 'Enter a comparison symbol', wording: 'Simulator wording', highlight: ['comparison'] };
    case 'value':
      return { message: 'Type a value, or click a field code to compare with', wording: 'Simulator wording', highlight: ['fields'] };
    case 'after':
      return { message: 'Enter AND, OR, or RUN QUERY', wording: 'Simulator wording', highlight: ['filter'] };
  }
}
