import type {
  Bundle,
  Cond,
  Diagnostic,
  FieldDef,
  FapRec,
  FieldRef,
  GradeRec,
  Operand,
  Query,
  JoinInfo,
  MathNode,
  DspRec,
  MstRec,
  SecRec,
  TableCode,
  ResultColumn,
  ResultRow,
  ResultSet,
  RunOptions,
  RunOutput,
  SortKey,
  Row,
  Student,
} from './types';
import { ABS_CODES, FIELDS_BY_TABLE, isoToUs, linkIndex, LIST_STU_FIELDS, TABLE_BY_CODE, usToIso } from './schema';

/** A runtime error in a query, shown like an Aeries/SQL error (for example divide by zero). */
export class QueryError extends Error {}

function evalMath(n: MathNode, row: Row): { v: number; dec: boolean } {
  if (n.t === 'num') return { v: n.v, dec: n.dec };
  if (n.t === 'field') return { v: Number(n.field.get(row)), dec: false };
  const l = evalMath(n.l, row);
  const r = evalMath(n.r, row);
  const dec = l.dec || r.dec;
  switch (n.op) {
    case '+':
      return { v: l.v + r.v, dec };
    case '-':
      return { v: l.v - r.v, dec };
    case '*':
      return { v: l.v * r.v, dec };
    case '/':
      if (r.v === 0) throw new QueryError('Divide by zero error encountered.');
      // Whole numbers divide to a whole number, as in SQL. A decimal (1.0) makes the result a decimal.
      return { v: dec ? l.v / r.v : Math.trunc(l.v / r.v), dec };
  }
}

function fmtMath(m: { v: number; dec: boolean }): string {
  if (!m.dec) return String(m.v);
  return m.v.toFixed(6).replace(/0+$/, '').replace(/\.$/, '.0');
}
import { parseQuery } from './parser';

export function studentKey(s: { sc: string; sn: number }): string {
  return `${s.sc}\u0001${s.sn}`;
}

/** Identity of one grade (class) record: the student plus period, course and section. */
export function gradeRecKey(g: GradeRec): string {
  return `${studentKey(g)}\u0001${g.pd}\u0001${g.cn}\u0001${g.se}`;
}

/** A student is active when STU.TG is blank. The code "I" marks an inactive student in this lab. */
export function isActive(s: Student): boolean {
  return s.tg.trim() === '';
}

function lower(s: string): string {
  return s.toLowerCase();
}

function cmpText(a: string, b: string): number {
  const x = lower(a);
  const y = lower(b);
  return x < y ? -1 : x > y ? 1 : 0;
}

/** Default STU order: last name, then first name (Official). School and student number break exact ties. */
export function defaultCompare(a: Student, b: Student): number {
  return cmpText(a.ln, b.ln) || cmpText(a.fn, b.fn) || cmpText(a.sc, b.sc) || a.sn - b.sn;
}

function disp(f: FieldDef, v: string | number): string {
  if (f.type === 'date') return isoToUs(String(v));
  return String(v);
}

function sortKeyFor(f: FieldDef, v: string | number): string | number {
  if (f.type === 'number') return Number(v);
  if (f.type === 'date') return String(v);
  return lower(String(v));
}

function compareKeys(a: string | number, b: string | number): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  const x = String(a);
  const y = String(b);
  return x < y ? -1 : x > y ? 1 : 0;
}

function compareOperands(left: FieldDef, op: string, s: Row, right: Operand): boolean {
  const lv = left.get(s);
  const rField = right.kind === 'field' ? right.field : undefined;
  const rv: string | number = rField ? rField.get(s) : (right as { text: string }).text;
  const blank = right.kind === 'literal' ? right.blank : false;

  if (op === ':' || op === ';') {
    const hay = lower(disp(left, lv));
    const needle = blank ? '' : lower(rField ? disp(rField, rv) : String(rv));
    const contains = hay.includes(needle);
    return op === ':' ? contains : !contains;
  }

  if (blank && left.type !== 'text') {
    // A number is never blank. A date is blank when it was never entered (NULL).
    const isBlank = left.type === 'date' && String(lv) === '';
    if (op === '=') return isBlank;
    if (op === '#') return !isBlank;
    return false;
  }

  let a: string | number;
  let b: string | number;
  const sameKind = !rField || rField.type === left.type;
  if (left.type === 'number' && sameKind) {
    a = Number(lv);
    b = Number(rv);
  } else if (left.type === 'date' && sameKind) {
    a = String(lv);
    b = rField ? String(rv) : (usToIso(String(rv)) ?? '');
    // A date never entered (NULL) matches no comparison with a date, as in SQL: only = NULL and # NULL find it.
    if (a === '' || b === '') return false;
  } else {
    a = lower(disp(left, lv));
    b = blank ? '' : lower(rField ? disp(rField, rv) : String(rv));
  }
  switch (op) {
    case '=':
      return a === b;
    case '#':
      return a !== b;
    case '<':
      return a < b;
    case '>':
      return a > b;
    case '<=':
      return a <= b;
    case '>=':
      return a >= b;
  }
  return false;
}

function evalCond(c: Cond, s: Row): boolean {
  if (c.type === 'and') return c.items.every((i) => evalCond(i, s));
  if (c.type === 'or') return c.items.some((i) => evalCond(i, s));
  return compareOperands(c.left, c.op, s, c.right);
}

/** Completed years from an ISO date to "today" (a birthday today counts as reached). */
export function completedYears(iso: string, today: string): number {
  const [by, bm, bd] = iso.split('-').map(Number);
  const [ty, tm, td] = today.split('-').map(Number);
  let years = ty - by;
  if (tm < bm || (tm === bm && td < bd)) years -= 1;
  return years;
}

function cellFor(ref: FieldRef, s: Row, today: string): { text: string; key: string | number } {
  if (ref.kind === 'field') {
    const v = ref.field.get(s);
    if (ref.describe) {
      const text = ref.field.describe?.(v) ?? '';
      return { text, key: lower(text) };
    }
    return { text: disp(ref.field, v), key: sortKeyFor(ref.field, v) };
  }
  if (ref.kind === 'math') {
    const m = evalMath(ref.node, s);
    return { text: fmtMath(m), key: m.v };
  }
  if (ref.kind === 'special') {
    const text = ref.special === 'NM' ? `${s.s.ln}, ${s.s.fn}` : s.s.mn.slice(0, 1).toUpperCase();
    return { text, key: lower(text) };
  }
  const iso = String(ref.field.get(s) ?? '');
  // A date never entered shows a blank date part; it sorts, compares and totals as 0 (dateFnField).
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso)) return { text: '', key: 0 };
  const [y, m, d] = iso.split('-').map(Number);
  let n: number;
  switch (ref.fn) {
    case 'DAY':
      n = d;
      break;
    case 'MONTH':
      n = m;
      break;
    case 'YEAR':
      n = y;
      break;
    case 'YEARS':
      n = completedYears(iso, today);
      break;
  }
  return { text: String(n), key: n };
}

type Column = Omit<ResultColumn, 'heading'>;

function columnFor(ref: FieldRef): Column {
  if (ref.kind === 'math') return { code: ref.label, description: 'Calculated', type: 'number' };
  if (ref.kind === 'field' && ref.describe) return { code: ref.label, description: `${ref.field.description} (description)`, type: 'text' };
  if (ref.kind === 'field') return { code: ref.label, description: ref.field.description, type: ref.field.type };
  if (ref.kind === 'special') {
    return { code: ref.label, description: ref.special === 'NM' ? 'Full Name' : 'Middle Initial', type: 'text' };
  }
  return { code: ref.label, description: `${ref.field.description} (${ref.fn.toLowerCase()})`, type: 'number' };
}

/** The TOTAL count column. Aeries heads it Total Rcds and shows it first (Official: the user's TOTAL STU GR BY GR, 12/11/2026). */
const TOTAL_COLUMN: ResultColumn = { code: 'Total Rcds', description: 'Number of records', heading: 'Total Rcds', type: 'number' };

/** Shown with LIST STU and no fields (Official: the user's LIST STU headings, 225 columns, 12/08/2026). */
const ALL_STU_NOTE = `In Aeries, LIST STU with no fields lists every student field, more than 200 columns from School to Date Timestamp. The lab lists the ${LIST_STU_FIELDS.length} it simulates, in the same order.`;

/**
 * Aeries heads each column with the field description, and numbers a description that repeats: STU has three
 * fields described Extn, headed Extn, Extn1 and Extn2 (Official: the user's LIST STU headings and Db Defs). A math
 * column keeps the expression (Simulator-assumed).
 */
export function withHeadings(columns: Column[]): ResultColumn[] {
  return numbered(columns, (c) => (c.description === 'Calculated' ? c.code : c.description));
}

/**
 * A TOTAL result heads its field columns with the field code, without the table: TOTAL STU GR BY GR is headed GR, and
 * TOTAL STU ADS DSP DSP.DS BY DSP.DS is headed DS (Official: the user's TOTAL results, 12/11/2026). Numbering a code
 * that repeats is Simulator-assumed, as for LIST.
 */
export function totalHeadings(columns: Column[]): ResultColumn[] {
  return numbered(columns, (c) => c.code.replace(/^([A-Z]{3,4})\.(?=.)/, (m, t: string) => (TABLE_BY_CODE[t] ? '' : m)));
}

function numbered(columns: Column[], base: (c: Column) => string): ResultColumn[] {
  const seen = new Map<string, number>();
  return columns.map((c) => {
    const b = base(c);
    const n = seen.get(b) ?? 0;
    seen.set(b, n + 1);
    return { ...c, heading: n === 0 ? b : `${b}${n}` };
  });
}

const DEFAULT_REFS: FieldRef[] = LIST_STU_FIELDS.map((f) => ({ kind: 'field', field: f, label: f.code }));

function sortKeyOf(k: SortKey, s: Row): string | number {
  const f = (k.ref as { field: FieldDef }).field;
  return sortKeyFor(f, f.get(s));
}

function defaultRefs(q: Query): FieldRef[] {
  if (q.fields.length > 0) return q.fields;
  if (q.table === 'STU' && q.tables.length === 0) return DEFAULT_REFS;
  // A single table other than STU shows all its fields. A multi-table query shows every field of every table in the path, qualified.
  if (q.tables.length === 0) return STU_FIELDS_OF(q.table).map((f) => ({ kind: 'field', field: f, label: f.code }));
  const all = [q.table, ...q.tables].flatMap((t) => (t === 'STU' ? LIST_STU_FIELDS : FIELDS_BY_TABLE[t]));
  return all.map((f) => ({ kind: 'field', field: f, label: `${f.table}.${f.code}` }));
}

function STU_FIELDS_OF(t: TableCode): FieldDef[] {
  return FIELDS_BY_TABLE[t];
}

/**
 * What one row means. On an STU path it is decided by the table that repeats per student (see manyTables); TCH, IDN and
 * AHS give one row per student, and MST, CRS and TCH after a class give one row per class, so they never decide it.
 */
const GRAIN: Record<string, { noun: JoinInfo['noun']; grain: string }> = {
  GRD: { noun: 'grade', grain: 'one row per grade record (one class for one student)' },
  ATT: { noun: 'attendance', grain: 'one row per attendance record (one student on one date)' },
  SEC: { noun: 'class', grain: 'one row per class (one section for one student)' },
  TCH: { noun: 'student', grain: 'one row per student (with that student\'s teacher)' },
  AHS: { noun: 'student', grain: 'one row per student (their attendance history for the year)' },
  IDN: { noun: 'student', grain: 'one row per student' },
  FOF: { noun: 'plan', grain: 'one row per 504 plan (one plan for one student)' },
  FAP: { noun: 'accommodation', grain: 'one row per accommodation (one for one student)' },
  CON: { noun: 'contact', grain: 'one row per contact (one parent or guardian of one student)' },
  TST: { noun: 'test', grain: 'one row per test record (one student, one test part)' },
  FLG: { noun: 'flag', grain: 'one row per red flag (one flagged table for one student)' },
  CSE: { noun: 'special education', grain: 'one row per special education record' },
  ADS: { noun: 'incident', grain: 'one row per discipline incident (one incident for one student)' },
  DSP: { noun: 'disposition', grain: 'one row per disposition (one consequence of one incident)' },
};
/** Tables that can give a student more than one row. FAP repeats within its FOF plan and DSP within its ADS incident, so each replaces its parent. */
const MANY: TableCode[] = ['GRD', 'ATT', 'SEC', 'FOF', 'FAP', 'CON', 'TST', 'FLG', 'CSE', 'ADS', 'DSP'];
function manyTables(tables: TableCode[]): TableCode[] {
  let m = tables.filter((t) => MANY.includes(t));
  if (m.includes('FAP')) m = m.filter((t) => t !== 'FOF');
  if (m.includes('DSP')) m = m.filter((t) => t !== 'ADS');
  return m;
}
function stuGrain(tables: TableCode[]): { noun: JoinInfo['noun']; grain: string } {
  const many = manyTables(tables);
  if (many.length === 1) return GRAIN[many[0]];
  if (many.length > 1) {
    return { noun: 'combined', grain: `one row per combination of ${many.join(' and ')} records of the same student` };
  }
  return GRAIN[tables.includes('AHS') ? 'AHS' : tables.includes('TCH') ? 'TCH' : 'IDN'];
}

const BASE_GRAIN: Record<string, { noun: JoinInfo['noun']; grain: string }> = {
  MST: { noun: 'section', grain: 'one row per section' },
  CRS: { noun: 'course', grain: 'one row per course' },
  TCH: { noun: 'teacher', grain: 'one row per teacher' },
};
/** Stands in for the student on rows that do not start at STU. Never readable: the parser rejects STU fields outside an STU path. */
const NO_STUDENT: Student = { sc: '', sn: 0, id: 0, ln: '', fn: '', mn: '', sx: '', gn: '', gr: 0, bd: '', pg: '', cu: 0, sem: '', cns: 0, lf: '', tg: '' };

/**
 * Builds the rows a query works on, one table at a time down the path. A related table joins each row to the
 * records that share the same school code AND student number (STU to GRD, ATT and SEC), as Aeries does (the user's
 * Db Defs prints confirm SC, SN for SEC, GRD and ATT). The lab has one school, 80, but every join still carries the school. TST,
 * FOF, FLG, AHS and CON link on Student ID in Aeries (TST.PID, FOF.ID, FLG.PID, AHS.ID, CON.PID = STU.ID), and CSE on
 * IDN.ID; every Student ID here belongs to one student, so school plus student number gives the same rows. SEC reaches MST through the school and
 * section (SC, SE), MST reaches CRS through the course (CN) and TCH through the school and teacher (SC, TN). GRD
 * carries its own CN and TN, so CRS and TCH can follow it. A row with no matching record is dropped, so a student with no related records gives no rows.
 * ADS, LAC and PGMS link on Student ID too (ADS.PID, LAC.ID, PGMS.ID), and DSP follows ADS on the incident (PID, SQ).
 * The Include Inactive box limits the STU side only (Simulator-assumed).
 */
function buildRows(q: Query, opts: RunOptions): Row[] {
  const key = (sc: string, sn: number) => `${sc}\u0001${sn}`;
  const mstBy = new Map<string, MstRec>((opts.mst ?? []).map((m) => [`${m.sc}\u0001${m.se}`, m]));
  const crsBy = new Map((opts.crs ?? []).map((c) => [c.cn, c]));
  // A teacher is school code plus teacher number (TCH's key in Db Defs), so every TCH lookup carries the school.
  const tchBy = new Map((opts.tch ?? []).map((t) => [`${t.sc}\u0001${t.tn}`, t]));
  const mstOf = (sec: SecRec) => mstBy.get(`${sec.sc}\u0001${sec.se}`);
  const mstSorted = [...(opts.mst ?? [])].sort((a, b) => cmpText(a.sc, b.sc) || a.pd - b.pd || a.se - b.se);

  let rows: Row[];
  if (q.table === 'STU') {
    const studs = opts.data
      .filter((s) => (opts.includeInactive || isActive(s)) && (!opts.restrict || opts.restrict.has(studentKey(s))))
      .sort(defaultCompare);
    rows = studs.map((s) => ({ s }));
  } else if (q.table === 'MST') {
    rows = mstSorted.map((m) => ({ s: NO_STUDENT, m }));
  } else if (q.table === 'CRS') {
    rows = [...(opts.crs ?? [])].sort((a, b) => cmpText(a.cn, b.cn)).map((c) => ({ s: NO_STUDENT, c }));
  } else {
    rows = [...(opts.tch ?? [])].sort((a, b) => cmpText(a.sc, b.sc) || a.tn - b.tn).map((t) => ({ s: NO_STUDENT, t }));
  }
  if (q.tables.length === 0) return rows;
  if (q.broken) return [];
  const group = <T extends { sc: string; sn: number }>(list: T[] | undefined): Map<string, T[]> => {
    const m = new Map<string, T[]>();
    for (const r of list ?? []) m.set(key(r.sc, r.sn), [...(m.get(key(r.sc, r.sn)) ?? []), r]);
    return m;
  };
  const path: TableCode[] = [q.table, ...q.tables];
  for (let i = 1; i < path.length; i++) {
    const t = path[i];
    // The earlier table this one links to (the nearest related one; see linkIndex). q.broken is unset, so it exists.
    const via = path[linkIndex(path, i)];
    const next: Row[] = [];
    if (t === 'GRD') {
      const by = group(opts.grades);
      for (const r of rows) {
        const gs = [...(by.get(key(r.s.sc, r.s.sn)) ?? [])].sort((a, b) => a.pd - b.pd || cmpText(a.cn, b.cn) || a.se - b.se);
        for (const g of gs) next.push({ ...r, g });
      }
    } else if (t === 'ATT') {
      const by = group(opts.att);
      for (const r of rows) {
        const as = [...(by.get(key(r.s.sc, r.s.sn)) ?? [])].sort((x, y) => (x.dt < y.dt ? -1 : x.dt > y.dt ? 1 : 0) || cmpText(x.al, y.al));
        for (const a of as) next.push({ ...r, a });
      }
    } else if (t === 'SEC') {
      const by = group(opts.sec);
      for (const r of rows) {
        const ss = [...(by.get(key(r.s.sc, r.s.sn)) ?? [])].sort((a, b) => (mstOf(a)?.pd ?? 0) - (mstOf(b)?.pd ?? 0) || a.se - b.se);
        for (const sec of ss) next.push({ ...r, sec });
      }
    } else if (t === 'MST') {
      for (const r of rows) {
        if (via === 'GRD' && r.g) {
          // GRD to MST: the grade record's section, at its school (MST SC, SE = GRD SC, SE).
          const m = mstBy.get(`${r.g.sc}\u0001${r.g.se}`);
          if (m) next.push({ ...r, m });
        } else if (via === 'SEC' && r.sec) {
          const m = mstOf(r.sec);
          if (m) next.push({ ...r, m });
        } else if (via === 'CRS' && r.c) {
          // CRS to MST: every section of the course.
          for (const m of mstSorted.filter((x) => x.cn === r.c!.cn)) next.push({ ...r, m });
        } else if (via === 'TCH' && r.t) {
          // TCH to MST: every section the teacher teaches at their own school.
          for (const m of mstSorted.filter((x) => x.sc === r.t!.sc && x.tn === r.t!.tn)) next.push({ ...r, m });
        }
      }
    } else if (t === 'CRS') {
      for (const r of rows) {
        const cn = via === 'MST' ? r.m?.cn : via === 'GRD' ? r.g?.cn : via === 'SEC' ? r.sec?.cn : undefined;
        const c = cn === undefined ? undefined : crsBy.get(cn);
        if (c) next.push({ ...r, c });
      }
    } else if (t === 'TCH') {
      for (const r of rows) {
        // Linked to STU, the teacher is the student's own teacher (STU.CU; 0 means none) at the student's school.
        // Linked to MST or GRD, it is that class's teacher at the class's school.
        const cls = via === 'MST' ? r.m : via === 'GRD' ? r.g : undefined;
        const sc = via === 'STU' ? r.s.sc : cls?.sc;
        const tn = via === 'STU' ? (r.s.cu === 0 ? undefined : r.s.cu) : cls?.tn;
        const tc = tn === undefined || sc === undefined ? undefined : tchBy.get(`${sc}\u0001${tn}`);
        if (tc) next.push({ ...r, t: tc });
      }
    } else if (t === 'AHS') {
      const by = group(opts.ahs);
      for (const r of rows) for (const ah of by.get(key(r.s.sc, r.s.sn)) ?? []) next.push({ ...r, ah });
    } else if (t === 'IDN') {
      for (const r of rows) next.push(r);
    } else if (t === 'CSE') {
      const by = group(opts.cse);
      for (const r of rows) for (const cs of by.get(key(r.s.sc, r.s.sn)) ?? []) next.push({ ...r, cs });
    } else if (t === 'FOF') {
      const by = group(opts.fof);
      for (const r of rows) for (const fo of by.get(key(r.s.sc, r.s.sn)) ?? []) next.push({ ...r, fo });
    } else if (t === 'CON') {
      const by = group(opts.con);
      for (const r of rows) for (const co of by.get(key(r.s.sc, r.s.sn)) ?? []) next.push({ ...r, co });
    } else if (t === 'TST') {
      const by = group(opts.tst);
      for (const r of rows) for (const ts of by.get(key(r.s.sc, r.s.sn)) ?? []) next.push({ ...r, ts });
    } else if (t === 'FLG') {
      const by = group(opts.flg);
      for (const r of rows) for (const fl of by.get(key(r.s.sc, r.s.sn)) ?? []) next.push({ ...r, fl });
    } else if (t === 'ADS') {
      // ADS links to the student on Student ID (ADS.PID); every Student ID here belongs to one student. Incidents come in
      // date order, then by SQ.
      const by = group(opts.ads);
      for (const r of rows) {
        const ads = [...(by.get(key(r.s.sc, r.s.sn)) ?? [])].sort((x, y) => (x.dt < y.dt ? -1 : x.dt > y.dt ? 1 : 0) || x.sq - y.sq);
        for (const ad of ads) next.push({ ...r, ad });
      }
    } else if (t === 'DSP') {
      // DSP follows ADS, and each disposition belongs to one incident: same student and SQ (Db Defs links DSP to ADS on PID and SQ).
      const incKey = (x: { sc: string; sn: number; sq: number }) => `${key(x.sc, x.sn)}\u0001${x.sq}`;
      const by = new Map<string, DspRec[]>();
      for (const dp of opts.dsp ?? []) by.set(incKey(dp), [...(by.get(incKey(dp)) ?? []), dp]);
      for (const r of rows) if (r.ad) for (const dp of [...(by.get(incKey(r.ad)) ?? [])].sort((x, y) => x.sq1 - y.sq1)) next.push({ ...r, dp });
    } else if (t === 'LAC') {
      const by = group(opts.lac);
      for (const r of rows) for (const lc of by.get(key(r.s.sc, r.s.sn)) ?? []) next.push({ ...r, lc });
    } else if (t === 'PGMS') {
      const by = group(opts.pgms);
      for (const r of rows) for (const pm of by.get(key(r.s.sc, r.s.sn)) ?? []) next.push({ ...r, pm });
    } else if (t === 'FAP') {
      // FAP follows FOF, and each accommodation belongs to one plan: same school, student number and plan number. The plan
      // number stands in for SQ (Db Defs links FAP to FOF on ID and SQ), so a student's ended plan never lends its
      // accommodations to the active one.
      const planKey = (x: { sc: string; sn: number; plan: number }) => `${key(x.sc, x.sn)}\u0001${x.plan}`;
      const by = new Map<string, FapRec[]>();
      for (const fp of opts.fap ?? []) by.set(planKey(fp), [...(by.get(planKey(fp)) ?? []), fp]);
      for (const r of rows) if (r.fo) for (const fp of by.get(planKey(r.fo)) ?? []) next.push({ ...r, fp });
    }
    rows = next;
  }
  return rows;
}

function legendFor(columns: ResultColumn[], rows: ResultRow[]): string[] | undefined {
  const i = columns.findIndex((c) => c.code === 'ATT.AL');
  if (i < 0) return undefined;
  const used = [...new Set(rows.map((r) => r.cells[i]))];
  const out = ABS_CODES.filter((c) => used.includes(c.code)).map((c) => `${c.code} = ${c.description} (${c.abbr})`);
  return out.length > 0 ? out : undefined;
}

export function evaluate(q: Query, opts: RunOptions): ResultSet {
  const base = buildRows(q, opts).filter((r) => !q.cond || evalCond(q.cond, r));
  const gr =
    q.table !== 'STU'
      ? (q.tables.includes('MST') && q.table !== 'MST' ? BASE_GRAIN.MST : BASE_GRAIN[q.table])
      : stuGrain(q.tables);
  const join: JoinInfo | undefined =
    q.tables.length > 0 || q.table !== 'STU'
      ? {
          tables: q.tables,
          table: (q.tables[q.tables.length - 1] ?? q.table) as TableCode,
          base: q.table,
          noun: gr.noun,
          grain: gr.grain,
          records: base.length,
          students: q.table === 'STU' ? new Set(base.map((r) => `${r.s.sc}\u0001${r.s.sn}`)).size : 0,
        }
      : undefined;
  const finish = (rs: ResultSet): ResultSet => ({ ...rs, join, legend: legendFor(rs.columns, rs.rows) });

  if (q.command === 'LIST') {
    let rows = base;
    if (q.by.length > 0) {
      rows = [...base].sort((a, b) => {
        for (const k of q.by) {
          const c = compareKeys(sortKeyOf(k, a), sortKeyOf(k, b));
          if (c !== 0) return k.desc ? -c : c;
        }
        return 0; // ties keep the default order (Array.sort is stable)
      });
    }
    const refs = defaultRefs(q);
    const out: ResultRow[] = rows.map((s) => {
      const cells = refs.map((r) => cellFor(r, s, opts.today));
      const rec = s.g ? gradeRecKey(s.g) : undefined;
      return { key: q.table === 'STU' ? studentKey(s.s) : undefined, rec, cells: cells.map((c) => c.text), sortKeys: cells.map((c) => c.key) };
    });
    return finish({ command: 'LIST', columns: withHeadings(refs.map(columnFor)), rows: out, includeInactive: opts.includeInactive, note: q.fields.length === 0 && q.table === 'STU' && q.tables.length === 0 ? ALL_STU_NOTE : undefined });
  }

  // TOTAL
  if (q.fields.length === 0) {
    const rows: ResultRow[] = base.length > 0 ? [{ cells: [String(base.length)], sortKeys: [base.length] }] : [];
    return finish({
      command: 'TOTAL',
      columns: [TOTAL_COLUMN],
      rows,
      includeInactive: opts.includeInactive,
    });
  }
  const groups = new Map<string, { cells: string[]; keys: (string | number)[]; n: number }>();
  for (const s of base) {
    const cells = q.fields.map((r) => cellFor(r, s, opts.today));
    const gk = cells.map((c) => c.text).join('\u0001');
    const g = groups.get(gk);
    if (g) g.n += 1;
    else groups.set(gk, { cells: cells.map((c) => c.text), keys: cells.map((c) => c.key), n: 1 });
  }
  const grouped = [...groups.values()].sort((a, b) => {
    for (let i = 0; i < q.by.length; i++) {
      const c = compareKeys(a.keys[i], b.keys[i]);
      if (c !== 0) return q.by[i].desc ? -c : c;
    }
    return 0;
  });
  return finish({
    command: 'TOTAL',
    columns: [TOTAL_COLUMN, ...totalHeadings(q.fields.map(columnFor))],
    rows: grouped.map((g) => ({ cells: [String(g.n), ...g.cells], sortKeys: [g.n, ...g.keys] })),
    includeInactive: opts.includeInactive,
  });
}

/** The run options for a data bundle: every table it has, plus the settings. */
export function bundleOptions(b: Bundle, includeInactive: boolean, today: string, restrict?: ReadonlySet<string> | null): RunOptions {
  return {
    includeInactive,
    today,
    data: b.students,
    grades: b.grades,
    att: b.att,
    sec: b.sec,
    mst: b.mst,
    crs: b.crs,
    tch: b.tch,
    ahs: b.ahs,
    cse: b.cse,
    fof: b.fof,
    fap: b.fap,
    con: b.con,
    tst: b.tst,
    flg: b.flg,
    ads: b.ads,
    dsp: b.dsp,
    lac: b.lac,
    pgms: b.pgms,
    restrict,
  };
}

/** Parse, validate and run a query. Typed and clicked queries both come through here. */
/**
 * Notes on valid paths whose rows are easy to misread: two tables that each repeat per student pair every record of one
 * with every record of the other, and TCH placed before MST or GRD links to STU (the student's own teacher).
 */
function pathNotes(q: Query): Diagnostic[] {
  if (q.table !== 'STU') return [];
  const path = [q.table, ...q.tables];
  const out: Diagnostic[] = [];
  const many = manyTables(q.tables);
  if (many.length > 1) {
    out.push({
      kind: 'info',
      severity: 'info',
      wording: 'Simulator wording',
      message: `${many.join(' and ')} each repeat per student, so every ${many[0]} record is paired with every ${many[1]} record of the same student`,
      detail: 'Each row is one combination, so the same grade, class or record appears several times. To see each record once, query the tables separately.',
    });
  }
  const ti = path.indexOf('TCH');
  if (ti > 0 && path[linkIndex(path, ti)] === 'STU' && path.slice(ti + 1).some((t) => t === 'MST' || t === 'GRD')) {
    out.push({
      kind: 'info',
      severity: 'info',
      wording: 'Simulator wording',
      message: 'TCH comes before MST or GRD, so it links to STU: TCH is each student\u2019s own teacher (STU.CU), not the class teacher',
      detail: 'For the class teacher, put TCH after MST or GRD, as in LIST STU SEC MST TCH.',
    });
  }
  return out;
}

export function runQuery(text: string, opts: RunOptions): RunOutput {
  const parsed = parseQuery(text);
  const hasError = parsed.diagnostics.some((d) => d.severity === 'error');
  if (!parsed.query || hasError) return { ok: false, diagnostics: parsed.diagnostics };
  if (parsed.query.command === 'KEEP' || parsed.query.command === 'SKIP') {
    return {
      ok: false,
      diagnostics: [
        ...parsed.diagnostics,
        { kind: 'unsupported', severity: 'error', wording: 'Simulator wording', message: `${parsed.query.command} runs in the KEEP and SKIP practice mode`, detail: 'Finish exercises 1 to 9 to unlock the mode, then run it from the Query screen.' },
      ],
    };
  }
  let result: ResultSet;
  try {
    result = evaluate(parsed.query, opts);
  } catch (e) {
    if (e instanceof QueryError) {
      return {
        ok: false,
        diagnostics: [...parsed.diagnostics, { kind: 'syntax', severity: 'error', wording: 'Simulator wording', message: e.message, detail: 'A calculation divided by zero. Add a condition that leaves out the zero rows, for example IF AHS.EN # 0 (the condition is applied before the calculation).' }],
      };
    }
    throw e;
  }
  const diagnostics = [...parsed.diagnostics, ...(result.rows.length > 0 ? pathNotes(parsed.query) : [])];
  if (result.rows.length === 0) {
    diagnostics.push({
      kind: 'empty',
      severity: 'info',
      wording: 'Aeries wording',
      message: 'Your query does not return any data!',
      detail: 'The query is valid, but no records matched. Check the condition, and whether Include Inactive Students should be ticked.',
    });
  }
  return { ok: true, diagnostics, result };
}
