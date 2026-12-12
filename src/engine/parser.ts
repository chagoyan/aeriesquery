import type { Cond, DateFn, Diagnostic, DiagKind, FieldDef, FieldRef, MathNode, Op, Operand, Query, SortKey, TableCode } from './types';
import { BASES, RELATED, dateFnField, FIELDS_BY_TABLE, linkIndex, lookupField, NOT_SIMULATED_FIELDS, relatedAfter, SIMULATED_TABLES, TABLE_BY_CODE, usToIso } from './schema';
import { LAB_TODAY } from '../data/helpers';
import { tokenize } from './tokenizer';
import type { Token } from './tokenizer';

/** Deepest ( ) nesting the parser accepts, so a pathological query gives an error instead of a stack overflow. */
const MAX_NESTING = 100;

/** The shortest valid path from STU to a table, for a suggestion (STU FOF FAP, STU SEC MST). */
function pathFromStu(t: TableCode): TableCode[] {
  const prev = new Map<TableCode, TableCode>();
  const queue: TableCode[] = ['STU'];
  while (queue.length > 0) {
    const at = queue.shift()!;
    if (at === t) break;
    for (const n of RELATED[at]) if (n !== 'STU' && !prev.has(n)) { prev.set(n, at); queue.push(n); }
  }
  const out: TableCode[] = [t];
  while (out[0] !== 'STU' && prev.has(out[0])) out.unshift(prev.get(out[0])!);
  return out[0] === 'STU' ? out : ['STU', t];
}

const OPS = new Set<string>(['=', '#', '<', '>', '>=', '<=', ':', ';']);
const DATE_FNS: DateFn[] = ['DAY', 'MONTH', 'YEAR', 'YEARS'];

export interface ParseOutput {
  query?: Query;
  diagnostics: Diagnostic[];
  tokens: Token[];
}

function diag(
  kind: DiagKind,
  message: string,
  detail?: string,
  token?: number,
  wording: Diagnostic['wording'] = 'Simulator wording',
  severity: Diagnostic['severity'] = 'error',
): Diagnostic {
  return { kind, severity, wording, message, detail, token };
}

function up(t: Token): string {
  return t.text.toUpperCase();
}

function isKeyword(t: Token): boolean {
  if (t.quoted) return false;
  const u = up(t);
  return u === 'AND' || u === 'OR' || u === 'BY' || u === 'IF' || OPS.has(u) || u === '(' || u === ')';
}

function levenshtein(a: string, b: string): number {
  const dp: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return dp[a.length][b.length];
}

function suggest(code: string, table: TableCode): string | undefined {
  const names = [...FIELDS_BY_TABLE[table].map((f) => f.code), ...(table === 'STU' ? ['NM', 'MI'] : [])];
  let best: string | undefined;
  let bestD = 2;
  for (const n of names) {
    const d = levenshtein(code, n);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

function splitGlued(t: string): string {
  return t.replace(/(>=|<=|[=#<>:;()])/g, ' $1 ').replace(/\s+/g, ' ').trim();
}

/** Characters that can appear in a math entry: numbers, field codes (with ?) and + - * / ( ). */
const MATH_CHARS = /^[A-Za-z0-9.?+\-*/()]+$/;
/** Splits one math entry into its numbers, fields and operators: AHS.PR/AHS.EN becomes AHS.PR, /, AHS.EN. */
const MATH_PIECE = /[+\-*/()]|[^+\-*/()]+/g;

/** The same text with a space after a leading (( and before a trailing )). */
function spaceMathEnds(t: string): string {
  return t.replace(/^\(\(/, '(( ').replace(/\)\)$/, ' ))');
}

/** The tables in a query's path. A path of more than one table requires table-qualified fields. */
interface Ctx {
  path: TableCode[];
  multi: boolean;
}

/** "STU", "STU or TCH", "STU, SEC or MST". */
function orList(items: string[]): string {
  return items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} or ${items[items.length - 1]}`;
}

function resolveRef(tok: Token, idx: number, ctx: Ctx): FieldRef | Diagnostic {
  if (tok.quoted) {
    return diag('unknown-field', `${tok.text} is text in quotes, not a field code`, 'Field codes are written without quotes, like LN or GR.', idx);
  }
  let t = up(tok);
  if (t === '((' || t === '))') {
    return diag('unsupported', 'Math can only be used in a LIST field list', 'Write the calculation among the fields, between (( and )). It cannot be used after BY or IF, or in TOTAL.', idx);
  }
  let wantDesc = false;
  if (t.length > 1 && t.endsWith('?')) {
    wantDesc = true;
    t = t.slice(0, -1);
  }
  if (/^ATT\.A\d$/.test(t)) {
    return diag('unsupported', 'Period attendance is not simulated.', 'Use ATT.AL, the all-day code. A0 to A9 are period-attendance codes, which this lab does not model.', idx);
  }
  let table: TableCode = ctx.path[0];
  let rest = t;
  const q4 = /^([A-Z]{3,4})\.(.+)$/.exec(t);
  // A four-letter prefix is a table only when it is one (PGMS); otherwise the text is read as before.
  const q = q4 && (q4[1].length === 3 || TABLE_BY_CODE[q4[1]]) ? q4 : null;
  if (q) {
    const tc = q[1];
    const def = TABLE_BY_CODE[tc];
    if (!def) {
      return diag('unknown-field', `${tok.text} starts with ${tc}, which is not a table code`, 'A table-qualified field looks like STU.LN or GRD.M1.', idx);
    }
    if (!ctx.path.includes(tc as TableCode)) {
      if (!def.simulated) return diag('unsupported', `${tok.text}: table ${tc} is not simulated`, `This lab simulates ${SIMULATED_TABLES.join(', ')}.`, idx);
      return diag(
        'unsupported',
        `${tok.text}: ${tc} is not in this query's table path (${ctx.path.join(' ')})`,
        `Add ${tc} to the table path first. Each table has to relate to a table before it in the path.`,
        idx,
      );
    }
    table = tc as TableCode;
    rest = q[2];
  } else if (ctx.multi) {
    const owners = ctx.path.filter((tb) => lookupField(tb, t) || (tb === 'STU' && (t === 'NM' || t === 'MI')));
    const tryText = owners.length > 0 ? `Try ${owners.map((o) => `${o}.${t}`).join(' or ')}.` : 'Check the Fields panel for the codes this lab simulates.';
    return diag(
      'unqualified-field',
      `${tok.text} needs its table in front, like ${ctx.path[0]}.${t}`,
      `Aeries documents table-qualified fields (like STU.LN) for queries over more than one table. This lab requires them everywhere in such a query: the field list, BY and IF. ${tryText}`,
      idx,
    );
  }
  const label = (code: string) => (ctx.multi ? `${table}.${code}` : code);
  if (table === 'STU' && (rest === 'NM' || rest === 'MI')) {
    if (wantDesc) return diag('unsupported', `${rest}? has no description list`, 'The ? suffix works on code fields like ATT.AL or CSE.DI.', idx);
    return { kind: 'special', special: rest, label: label(rest) };
  }
  const dot = rest.indexOf('.');
  if (dot > 0) {
    const base = rest.slice(0, dot);
    const fn = rest.slice(dot + 1) as DateFn;
    if (DATE_FNS.includes(fn)) {
      const f = lookupField(table, base);
      if (!f) {
        return diag('unknown-field', `${base} is not a field code in ${table}`, undefined, idx);
      }
      if (f.type !== 'date') {
        return diag('unsupported', `.${fn} only works on a date field`, `${base} is not a date field. Date fields include BD, ATT.DT, CSE.ED and FOF.SD.`, idx);
      }
      if (wantDesc) return diag('unsupported', 'A date part has no description list', undefined, idx);
      return { kind: 'datefn', field: f, fn, label: `${label(base)}.${fn}` };
    }
    return diag('unknown-field', `${tok.text} is not a field code`, 'The documented date functions are .DAY, .MONTH, .YEAR and .YEARS.', idx);
  }
  const f = lookupField(table, rest);
  if (f && wantDesc) {
    if (!f.describe) {
      const withList = ctx.path.flatMap((tb) => FIELDS_BY_TABLE[tb].filter((x) => x.describe).map((x) => (ctx.multi ? `${tb}.${x.code}` : x.code)));
      return diag('unsupported', `${f.code}? has no description list in this lab`, `The ? suffix works on code fields. In this path: ${withList.join(', ') || 'none'}.`, idx);
    }
    return { kind: 'field', field: f, label: `${label(f.code)}?`, describe: true };
  }
  if (f) return { kind: 'field', field: f, label: label(f.code) };
  const known = NOT_SIMULATED_FIELDS[table]?.[rest];
  if (known !== undefined) {
    const name = label(rest);
    return diag(
      'unsupported',
      `${name} is an Aeries field that this lab does not simulate`,
      `${known ? `${name} (${known})` : name} appears in the Aeries Beginning Query examples. The Fields panel lists the ${table} fields this lab has.`,
      idx,
    );
  }
  const sug = suggest(rest, table);
  return diag(
    'unknown-field',
    `${tok.text} is not a field code in ${table}`,
    sug ? `Did you mean ${ctx.multi ? `${table}.${sug}` : sug}? Check the Fields panel for the codes this lab simulates.` : 'Check the Fields panel for the codes this lab simulates.',
    idx,
  );
}

function isDiag(x: FieldRef | Diagnostic): x is Diagnostic {
  return (x as Diagnostic).severity !== undefined;
}

export function parseQuery(text: string): ParseOutput {
  const diags: Diagnostic[] = [];
  const tk = tokenize(text);
  const tokens = tk.tokens;
  const fail = (d: Diagnostic): ParseOutput => {
    diags.push(d);
    return { diagnostics: diags, tokens };
  };

  if (tk.unterminatedAt !== undefined) {
    return fail(diag('syntax', 'A quote was opened and never closed', 'Close the text with another " character.', tk.unterminatedAt));
  }
  if (tokens.length === 0) {
    return fail(diag('syntax', 'Enter Command', 'Start with LIST or TOTAL.', undefined, 'Aeries wording'));
  }

  // Command
  const cmd = up(tokens[0]);
  if (cmd === 'CHANGE') {
    return fail(diag('unsupported', 'Not simulated in this lab.', undefined, 0));
  }
  if (cmd !== 'LIST' && cmd !== 'TOTAL' && cmd !== 'KEEP' && cmd !== 'SKIP') {
    const asTable = TABLE_BY_CODE[cmd];
    return fail(diag('syntax', `"${tokens[0].text}" is not a command`, asTable ? 'A query starts with a command (LIST or TOTAL), then the table code.' : 'Start with LIST or TOTAL.', 0));
  }

  // Pre-scan for glued tokens and syntax this lab does not simulate.
  // Between (( and )) the operators + - * / and parentheses need no spaces (Aeries' own examples write AHS.PR/AHS.EN),
  // so math entries are left to parseMath, which splits them.
  let inMath = false;
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.quoted) {
      if (tk.gluedAfterQuote.includes(i)) {
        return fail(diag('missing-space', `A space is missing after ${tok.text}`, 'Aeries needs a space between every entry in a query.', i));
      }
      continue;
    }
    const t = tok.text;
    const tu = t.toUpperCase();
    if (t === '((') inMath = true;
    else if (t === '))' || tu === 'BY' || tu === 'IF') inMath = false;
    else if (inMath && MATH_CHARS.test(t)) continue;
    else if (t.startsWith('((')) {
      return fail(
        diag(
          'missing-space',
          `"${t}" is missing a space`,
          `Put a space after (( and before )). Inside the math, + - * / need no spaces. Try: ${spaceMathEnds(t)}`,
          i,
        ),
      );
    }
    if (t === '\\') {
      return fail(diag('unsupported', '\\ is not simulated in this lab', 'The \\ new-line character (label layout) is not part of this build.', i));
    }
    if (/\\/.test(t) || /\?./.test(t)) {
      return fail(diag('unsupported', `${t} is not simulated in this lab`, 'A description lookup written like CL?HL, and the \\ new-line character, are not part of this build. A field followed by ? (CSE.DI?) is.', i));
    }
    if (t.toUpperCase() === 'BARCODE') {
      return fail(diag('unsupported', 'BARCODE is not simulated in this lab', 'Labels and barcodes are not part of this build.', i));
    }
    if (/[=#<>:;()"]/.test(t) && !OPS.has(t) && t !== '(' && t !== ')' && t !== '((' && t !== '))') {
      return fail(diag('missing-space', `"${t}" is missing a space`, `Aeries needs a space between every entry. Try: ${splitGlued(t)}`, i));
    }
  }

  // Table
  if (tokens.length < 2) {
    return fail(diag('syntax', 'Enter table code', `Type a table code after ${cmd}, for example STU.`, undefined, 'Aeries wording'));
  }
  const tableTok = tokens[1];
  const tcode = up(tableTok);
  const tdef = TABLE_BY_CODE[tcode];
  if (!tdef || tableTok.quoted) {
    return fail(diag('invalid-table', 'Invalid table code', `"${tableTok.text}" is not a table code in this lab. Start with ${BASES.join(', ')}; related tables can follow. In Aeries you would click New and enter the statement again.`, 1, 'Aeries wording'));
  }
  if (!tdef.simulated) {
    return fail(diag('unsupported', `Table ${tcode} (${tdef.description}) is not simulated`, `This lab simulates ${SIMULATED_TABLES.join(', ')}.`, 1));
  }
  if (!BASES.includes(tcode as TableCode)) {
    return fail(
      diag(
        'unsupported',
        `Start the table path with ${BASES.join(', ')}, then add ${tcode}`,
        `Aeries only allows related tables after the first table, and order matters (STU SEC MST works; STU MST SEC does not). In Aeries any table can come first, but this lab starts a path with ${BASES.join(', ')}. Try: ${cmd} ${pathFromStu(tcode as TableCode).join(' ')} ...`,
        1,
      ),
    );
  }
  const base = tcode as TableCode;

  let p = 2;
  const tables: TableCode[] = [];
  while (tokens[p] && !tokens[p].quoted && TABLE_BY_CODE[up(tokens[p])]) {
    const u2 = up(tokens[p]);
    const d2 = TABLE_BY_CODE[u2];
    if (!d2.simulated) {
      return fail(diag('unsupported', `Table ${u2} (${d2.description}) is not simulated`, `The tables in this lab are ${SIMULATED_TABLES.join(', ')}.`, p));
    }
    if (u2 === base) {
      return fail(diag('unsupported', `${u2} is already the first table`, 'Name each table once.', p));
    }
    if (tables.includes(u2 as TableCode)) {
      return fail(diag('unsupported', `${u2} is already in the table path`, 'Name each table once.', p));
    }
    if (u2 === 'STU') {
      return fail(diag('unsupported', 'STU can only be the first table', `Start the path with STU, then add the related tables. Try: ${cmd} ${pathFromStu(base).join(' ')} ...`, p));
    }
    tables.push(u2 as TableCode);
    p++;
  }
  const ctx: Ctx = { path: [base, ...tables], multi: tables.length > 0 };
  let broken: Query['broken'];
  let brokenAt = -1;
  for (let i = 1; i < ctx.path.length && !broken; i++) {
    if (linkIndex(ctx.path, i) < 0) {
      broken = { from: ctx.path[i - 1], to: ctx.path[i] };
      brokenAt = i;
    }
  }
  if (broken) {
    const before = ctx.path.slice(0, brokenAt);
    const canAdd = relatedAfter(before);
    diags.push(
      diag(
        'info',
        `${broken.to} does not relate to ${orList(before)}, so this chain returns no data`,
        `In Aeries each table must relate to a table before it in the path (STU SEC MST works; STU MST SEC does not, because MST relates to SEC but not to STU). When the chain breaks the query runs and returns no data, not an error. After ${before.join(' ')} you can add: ${canAdd.join(', ') || 'no further tables'}.`,
        p - 1,
        'Simulator wording',
        'info',
      ),
    );
  }

  // Math: (( expression )) in a field list. Numbers with a decimal point are decimals, the rest whole numbers.
  // + - * / and parentheses may be written with or without spaces: AHS.PR/AHS.EN and AHS.PR / AHS.EN are the same.
  const parseMath = (start: number): { ref: FieldRef; next: number } | Diagnostic => {
    let end = start + 1;
    while (end < tokens.length && !(tokens[end].text === '))' && !tokens[end].quoted)) end++;
    if (end >= tokens.length) {
      const glued = tokens.slice(start + 1).findIndex((x) => !x.quoted && x.text.endsWith('))'));
      if (glued >= 0) {
        const g = tokens[start + 1 + glued];
        return diag('missing-space', `"${g.text}" is missing a space before ))`, `Put a space before )). Try: ${spaceMathEnds(g.text)}`, start + 1 + glued);
      }
      return diag('syntax', 'A math expression was opened with (( and never closed', 'End it with )), with a space before it.', start);
    }
    // Each piece is a number, a field, an operator or a parenthesis, with the index of the entry it came from.
    const inner: { tok: Token; idx: number }[] = [];
    for (let j = start + 1; j < end; j++) {
      const tj = tokens[j];
      if (tj.quoted) {
        inner.push({ tok: tj, idx: j });
        continue;
      }
      for (const m of tj.text.matchAll(MATH_PIECE)) {
        const at = tj.start + m.index!;
        inner.push({ tok: { text: m[0], start: at, end: at + m[0].length, quoted: false }, idx: j });
      }
    }
    if (inner.length === 0) return diag('missing-value', 'Nothing between (( and ))', 'For example: (( 100 * AHS.PR / AHS.EN )).', start);
    const label: string[] = [];
    let k = 0;
    const err = (message: string, detail?: string): Diagnostic => diag('syntax', message, detail, inner[Math.min(k, inner.length - 1)].idx);
    const isOp = (x: Token | undefined, ops: string): boolean => !!x && !x.quoted && x.text.length === 1 && ops.includes(x.text);
    let depth = 0;
    const factor = (): MathNode | Diagnostic => {
      const tk0 = inner[k]?.tok;
      if (!tk0) return err('The math expression ends too early', 'A number or a field has to follow each + - * /.');
      if (isOp(tk0, '(')) {
        if (depth >= MAX_NESTING) return err('Too many parentheses inside one another', `Use at most ${MAX_NESTING} levels of ( ).`);
        label.push('(');
        k++;
        depth++;
        const e = expr();
        depth--;
        if ('severity' in e) return e;
        if (!isOp(inner[k]?.tok, ')')) return err('A closing parenthesis ) is missing inside the math');
        label.push(')');
        k++;
        return e;
      }
      if (isOp(tk0, '+-*/)')) {
        return err(`A number or a field is missing before "${tk0.text}"`, 'Put a number or a field on each side of + - * /, for example (( 100 * AHS.PR / AHS.EN )).');
      }
      if (!tk0.quoted && /^\d+(\.\d+)?$/.test(tk0.text)) {
        label.push(tk0.text);
        k++;
        return { t: 'num', v: Number(tk0.text), dec: tk0.text.includes('.') };
      }
      const r = resolveRef(tk0, inner[k].idx, ctx);
      if (isDiag(r)) return r;
      if (r.kind !== 'field' || r.describe || r.field.type !== 'number') {
        return diag('bad-value', `${tk0.text} is not a number field`, 'Math works on numbers and number fields, like AHS.PR or GR.', inner[k].idx);
      }
      label.push(r.label);
      k++;
      return { t: 'field', field: r.field };
    };
    const term = (): MathNode | Diagnostic => {
      let l = factor();
      if ('severity' in l) return l;
      while (isOp(inner[k]?.tok, '*/')) {
        const op = inner[k].tok.text as '*' | '/';
        label.push(op);
        k++;
        const r = factor();
        if ('severity' in r) return r;
        l = { t: 'op', op, l, r };
      }
      return l;
    };
    const expr = (): MathNode | Diagnostic => {
      let l = term();
      if ('severity' in l) return l;
      while (isOp(inner[k]?.tok, '+-')) {
        const op = inner[k].tok.text as '+' | '-';
        label.push(op);
        k++;
        const r = term();
        if ('severity' in r) return r;
        l = { t: 'op', op, l, r };
      }
      return l;
    };
    const node = expr();
    if ('severity' in node) return node;
    if (k < inner.length) return err(`Unexpected "${inner[k].tok.text}" in the math`, 'Put + - * / between numbers and fields.');
    // The column label is the expression with one space around each piece, so AHS.PR/AHS.EN and AHS.PR / AHS.EN label alike.
    return { ref: { kind: 'math', node, label: `(( ${label.join(' ')} ))` }, next: end + 1 };
  };

  // Fields
  const fields: FieldRef[] = [];
  while (p < tokens.length) {
    const tok = tokens[p];
    const u = up(tok);
    if (!tok.quoted && (u === 'BY' || u === 'IF')) break;
    if (isKeyword(tok)) {
      return fail(diag('syntax', `"${tok.text}" is not a field code`, 'Conditions start with IF, and sort fields start with BY.', p));
    }
    if (!tok.quoted && TABLE_BY_CODE[u]) {
      if (TABLE_BY_CODE[u].simulated) {
        return fail(diag('unsupported', `Put ${u} in the table path, before any fields`, `Tables come first in the statement, right after the command. Try: ${cmd} ${[base, ...tables, u].join(' ')} ...`, p));
      }
      return fail(diag('unsupported', `Table ${u} is not simulated`, `The related tables in this lab are ${SIMULATED_TABLES.filter((t) => t !== 'STU').join(', ')}.`, p));
    }
    if (!tok.quoted && tok.text === '((') {
      const m = parseMath(p);
      if ('severity' in m) return fail(m);
      fields.push(m.ref);
      p = m.next;
      continue;
    }
    const ref = resolveRef(tok, p, ctx);
    if (isDiag(ref)) return fail(ref);
    fields.push(ref);
    p++;
  }

  // BY
  const by: SortKey[] = [];
  if (p < tokens.length && up(tokens[p]) === 'BY' && !tokens[p].quoted) {
    p++;
    while (p < tokens.length) {
      const tok = tokens[p];
      const u = up(tok);
      if (!tok.quoted && u === 'IF') break;
      if (!tok.quoted && u === 'BY') {
        return fail(diag('syntax', 'BY appears twice', 'List every sort field after a single BY.', p));
      }
      if (!tok.quoted && (u === 'DESC' || u === 'REV' || u === '^')) {
        if (by.length === 0) {
          return fail(diag('syntax', `${tok.text} must come after a sort field`, 'Write the field first, then DESC, REV or ^ to reverse it.', p));
        }
        by[by.length - 1].desc = true;
        p++;
        continue;
      }
      if (isKeyword(tok)) {
        return fail(diag('syntax', `"${tok.text}" is not a sort field`, undefined, p));
      }
      const ref = resolveRef(tok, p, ctx);
      if (isDiag(ref)) return fail(ref);
      if (ref.kind === 'special') {
        return fail(diag('unsupported', `${ref.label} cannot be used after BY`, 'NM combines two fields. Sort with BY LN FN instead.', p));
      }
      if (ref.kind === 'field' && ref.describe) {
        return fail(diag('unsupported', `${ref.label} cannot be used after BY`, `The ? description works in the field list only. Sort by ${ref.field.code} instead.`, p));
      }
      if (ref.kind === 'datefn') {
        by.push({ ref: { kind: 'field', field: dateFnField(ref.field, ref.fn, LAB_TODAY), label: ref.label }, desc: false });
        p++;
        continue;
      }
      by.push({ ref, desc: false });
      p++;
    }
    if (by.length === 0) {
      return fail(diag('missing-value', 'Enter a sort field after BY', 'For example: BY LN FN.', undefined));
    }
  }

  // IF
  let cond: Cond | undefined;
  if (p < tokens.length) {
    // tokens[p] is IF here
    p++;
    if (p >= tokens.length) {
      return fail(diag('missing-value', 'Enter a condition after IF', 'For example: IF GR = 12.'));
    }
    let failed: Diagnostic | undefined;
    const bad = (d: Diagnostic): null => {
      failed = d;
      return null;
    };

    const parseCmp = (): Cond | null => {
      const ft = tokens[p];
      if (!ft) return bad(diag('missing-value', 'The condition ends too early', 'Add a field, a comparison and a value.'));
      if (isKeyword(ft)) {
        return bad(diag('syntax', `"${ft.text}" cannot start a comparison`, 'A comparison is a field code, a comparison symbol and a value, like GR = 12.', p));
      }
      let ref = resolveRef(ft, p, ctx);
      if (isDiag(ref)) return bad(ref);
      if (ref.kind === 'special') {
        return bad(diag('unsupported', `${ref.label} cannot be used after IF`, 'NM combines two fields, so Aeries does not allow it after IF or in TOTAL. Test LN or FN instead.', p));
      }
      if (ref.kind === 'datefn') ref = { kind: 'field', field: dateFnField(ref.field, ref.fn, LAB_TODAY), label: ref.label };
      if (ref.kind === 'field' && ref.describe) {
        return bad(diag('unsupported', `${ref.label} cannot be used after IF`, `The ? description works in the field list only. Compare ${ref.field.code} itself.`, p));
      }
      if (ref.kind === 'math') return bad(diag('unsupported', 'Math cannot be used after IF', undefined, p));
      p++;
      const opTok = tokens[p];
      if (!opTok) return bad(diag('missing-value', `Enter a comparison after ${ref.label}`, 'Use one of = # > >= < <= : ;'));
      if (opTok.quoted || !OPS.has(opTok.text)) {
        return bad(diag('syntax', `"${opTok.text}" is not a comparison symbol`, 'Use one of = # > >= < <= : ;', p));
      }
      const op = opTok.text as Op;
      p++;
      const vt = tokens[p];
      if (!vt || (!vt.quoted && (up(vt) === 'AND' || up(vt) === 'OR' || vt.text === ')'))) {
        return bad(diag('missing-value', `Enter a value after ${op}`, 'Type a value, a quoted value, or a field code. Use " " to test for blank.', vt ? p : undefined));
      }
      let right: Operand;
      if (vt.quoted) {
        const inner = vt.text.slice(1, -1);
        right = { kind: 'literal', text: inner, blank: inner.trim() === '' };
      } else {
        const u = up(vt);
        const qm = /^([A-Z]{3,4})\.(.+)$/.exec(u);
        let rf: FieldDef | undefined;
        if (qm && TABLE_BY_CODE[qm[1]]) {
          // TABLE.FIELD with a real table code is a field reference, so it gets the same checks as a field in the field
          // list. An unknown field, or a table outside the path, is an error rather than text (Simulator-assumed: the
          // Aeries articles do not say what happens). Text that looks like this, such as ATT.NET, can be quoted.
          const quoteHint = `To compare with the text ${vt.text} itself, put it in quotes: "${vt.text}".`;
          const r = resolveRef(vt, p, ctx);
          if (isDiag(r)) return bad({ ...r, detail: r.detail ? `${r.detail} ${quoteHint}` : quoteHint });
          if (r.kind !== 'field' || r.describe) {
            return bad(diag('unsupported', `${vt.text} cannot be the value in a comparison`, `The value after a comparison symbol can be a plain field such as STU.LN. ${quoteHint}`, p));
          }
          rf = r.field;
        } else if (!qm && !ctx.multi && u !== 'NULL') {
          rf = lookupField(ctx.path[0], u);
        }
        if (u === 'NULL') {
          right = { kind: 'literal', text: '', blank: true };
        } else if (rf) {
          right = { kind: 'field', field: rf };
          diags.push(
            diag('info', `${vt.text} is treated as a field code, not as text`, 'To compare against the text itself, put it in quotes.', p, 'Simulator wording', 'info'),
          );
        } else {
          right = { kind: 'literal', text: vt.text, blank: false };
        }
      }
      p++;
      if (right.kind === 'literal' && !right.blank && op !== ':' && op !== ';') {
        if (ref.field.type === 'number' && !/^-?\d+(\.\d+)?$/.test(right.text.trim())) {
          return bad(diag('bad-value', `${ref.field.code} is a number field, but "${right.text}" is not a number`, 'Compare it with a number, like GR = 12.', p - 1));
        }
        if (ref.field.type === 'date' && usToIso(right.text) === null) {
          return bad(diag('bad-value', `${ref.field.code} is a date field; "${right.text}" is not a date`, 'Write dates as MM/DD/YYYY, for example 01/15/2009.', p - 1));
        }
      }
      return { type: 'cmp', left: (ref as { field: FieldDef }).field, op, right };
    };

    let depth = 0;
    const parsePrimary = (): Cond | null => {
      const tok = tokens[p];
      if (!tok) return bad(diag('missing-value', 'The condition ends too early', 'Add a field, a comparison and a value.'));
      if (!tok.quoted && tok.text === '(') {
        if (depth >= MAX_NESTING) return bad(diag('syntax', 'Too many parentheses inside one another', `Use at most ${MAX_NESTING} levels of ( ).`, p));
        p++;
        depth++;
        const inner = parseOr();
        depth--;
        if (!inner) return null;
        if (!tokens[p] || tokens[p].text !== ')') {
          return bad(diag('syntax', 'A closing parenthesis ) is missing', 'Every ( needs a matching ).', tokens[p] ? p : undefined));
        }
        p++;
        return inner;
      }
      return parseCmp();
    };

    const parseAnd = (): Cond | null => {
      const first = parsePrimary();
      if (!first) return null;
      const items: Cond[] = [first];
      while (tokens[p] && !tokens[p].quoted && up(tokens[p]) === 'AND') {
        p++;
        const next = parsePrimary();
        if (!next) return null;
        items.push(next);
      }
      return items.length === 1 ? items[0] : { type: 'and', items };
    };

    const parseOr = (): Cond | null => {
      const first = parseAnd();
      if (!first) return null;
      const items: Cond[] = [first];
      while (tokens[p] && !tokens[p].quoted && up(tokens[p]) === 'OR') {
        p++;
        const next = parseAnd();
        if (!next) return null;
        items.push(next);
      }
      return items.length === 1 ? items[0] : { type: 'or', items };
    };

    const parsed = parseOr();
    if (!parsed) return fail(failed ?? diag('syntax', 'The condition is not complete'));
    if (p < tokens.length) {
      return fail(diag('syntax', `Unexpected "${tokens[p].text}"`, 'Join conditions with AND or OR.', p));
    }
    cond = parsed;
  }

  // KEEP and SKIP: STU only, no fields, no BY, and an IF condition (practice mode).
  if (cmd === 'KEEP' || cmd === 'SKIP') {
    if (tables.length > 0 || base !== 'STU') {
      return fail(diag('unsupported', `${cmd} works on STU only in this lab`, 'Aeries also allows related tables after STU. The simulator supports STU alone (a documented simplification).', 2));
    }
    if (fields.length > 0 || by.length > 0) {
      return fail(diag('syntax', `${cmd} takes no fields and no BY`, `Write: ${cmd} STU IF condition`, 2));
    }
    if (!cond) {
      return fail(diag('missing-value', `${cmd} needs an IF condition`, `For example: ${cmd} STU IF GR = 12`));
    }
  }

  // TOTAL rules
  if (cmd === 'TOTAL') {
    fields.forEach((f, i) => {
      if (f.kind === 'datefn') fields[i] = { kind: 'field', field: dateFnField(f.field, f.fn, LAB_TODAY), label: f.label };
    });
    for (const f of fields) {
      if (f.kind === 'special') {
        return fail(diag('unsupported', `${f.label} cannot be used in a TOTAL query`, 'NM combines two fields, so Aeries does not allow it in TOTAL queries. Total by LN or FN instead.'));
      }
      if (f.kind === 'math') {
        return fail(diag('unsupported', 'Math cannot be used in a TOTAL query in this lab', 'Calculate in a LIST query instead.'));
      }
      if (f.kind === 'field' && f.describe) {
        return fail(diag('unsupported', `${f.label} cannot be used in a TOTAL query`, `Total by ${f.field.code} itself.`));
      }
    }
    const fieldCodes = fields.map((f) => f.label);
    const byCodes = by.map((b) => b.ref.label);
    if (fields.length === 0) {
      if (by.length > 0) {
        return fail(diag('syntax', 'TOTAL with no fields cannot have BY', 'Either name the fields to total by, or remove BY for one overall count.'));
      }
    } else if (by.length === 0) {
      return fail(diag('syntax', 'TOTAL needs a BY that lists every field', `Try: TOTAL ${[base, ...tables].join(' ')} ${fieldCodes.join(' ')} BY ${fieldCodes.join(' ')}`));
    } else if (fieldCodes.join(' ') !== byCodes.join(' ')) {
      // Aeries documents that every TOTAL field must be in BY. The same order is this lab's rule (Simulator-assumed):
      // every Aeries example uses it, and no article states what another order does.
      const sameFields = [...fieldCodes].sort().join(' ') === [...byCodes].sort().join(' ');
      if (sameFields) {
        return fail(
          diag(
            'syntax',
            'BY lists the TOTAL fields in a different order',
            `Fields: ${fieldCodes.join(' ')}. BY: ${byCodes.join(' ')}. This lab requires the same order, as in every Aeries example. Try: BY ${fieldCodes.join(' ')}`,
          ),
        );
      }
      return fail(diag('syntax', 'BY must list the same fields, in the same order', `Fields: ${fieldCodes.join(' ')}. BY: ${byCodes.join(' ')}. Try: BY ${fieldCodes.join(' ')}`));
    }
  }

  const query: Query = { command: cmd, table: base, tables, broken, fields, by, cond };
  return { query, diagnostics: diags, tokens };
}
