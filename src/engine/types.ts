// Shared types for the Aeries Query Practice Lab engine.
// Everything here is a simulator: fictional data, unofficial.

export type FieldType = 'text' | 'number' | 'date';

/** Where a documented behavior comes from: an Aeries source, a secondary source, or the simulator's own choice. */
export type SourceTag = 'Official' | 'Aeries-hosted' | 'Secondary' | 'Assumed';

export interface Student {
  sc: string; // School
  sn: number; // Student#
  id: number; // Student ID (fictional)
  ln: string; // Last Name
  fn: string; // First Name
  mn: string; // Middle Name
  sx: string; // Sex
  gn: string; // Gender
  gr: number; // Grade
  bd: string; // Birthdate, ISO YYYY-MM-DD internally
  pg: string; // Parent/guardian
  cu: number; // Tchr Num (0 = none)
  sem: string; // StuEmail (invented)
  cns: number; // Counselor, a staff number (invented)
  lf: string; // LangFlu code: 1, 2, 3 or 4 (the codes in the user's Aeries; values invented)
  tg: string; // Tag / Status ('' = active, 'I' = inactive in this lab)
}

export type Dataset = Student[];

export type TableCode = 'STU' | 'GRD' | 'ATT' | 'SEC' | 'MST' | 'CRS' | 'TCH' | 'AHS' | 'IDN' | 'CSE' | 'FOF' | 'FAP' | 'CON' | 'TST' | 'FLG' | 'ADS' | 'DSP' | 'LAC' | 'PGMS';

/**
 * One grade record: a student's class, with its marks. GRD has ten mark fields, M1 to M10, one per grading period
 * (1st Prg, 1st Qtr, 2nd Prg, 2nd Qtr, 1st Sem, 3rd Prg, 3rd Qtr, 4th Prg, 4th Qtr, 2nd Sem). On the lab's today
 * (12/05/2026) only the first three have posted, so M4 to M10 are blank and are not stored.
 */
export interface GradeRec {
  sc: string;
  sn: number;
  pd: number; // Period 1 to 7; 8 holds only after-school athletics sections
  cn: string; // Course# (GRD.CN)
  se: number; // Section# (GRD.SE)
  tn: number; // Teacher# (GRD.TN; 0 = placeholder teacher)
  m1: string; // Mark1: 1st Prg
  m2: string; // Mark2: 1st Qtr
  m3: string; // Mark3: 2nd Prg, the latest posted grading period on the lab's today
}

/** One attendance record: a student's all-day code on one date. */
export interface AttRec {
  sc: string;
  sn: number;
  dt: string; // Date (ATT.DT), ISO YYYY-MM-DD internally
  al: string; // All day (ATT.AL): the all-day code from the ABS list
}

/** Seeded attendance-history figures for one student over the reporting window, modeled on AHS.EN (days enrolled) and AHS.PR (days present). */
export interface AhsRec {
  sc: string;
  sn: number;
  en: number;
  pr: number;
}

/**
 * One attendance-history row (AHS): one student, one school year. Counts come from the seeded history and the attendance
 * records. In Aeries AHS is keyed by Student ID, year and school (SCL), so a student who changed schools has a row for each.
 */
export interface AhsRow {
  sc: string;
  sn: number;
  yr: string; // Year, the school year "2026-2027"
  scl: string; // School
  en: number; // Enrolled: days enrolled
  pr: number; // Present: days present
  ab: number; // Absences: days absent
  ae: number; // Excused: excused absences
  au: number; // Unexcused: unexcused absences
  td: number; // Tardies
  su: number; // Days of Suspension
}

/** One special-education record (CSE), at most one per student as in Aeries (keyed by Student ID). A blank ExitDate (xd) means the record is active. */
export interface CseRec {
  sc: string;
  sn: number;
  di: number; // Disability code (varchar 3 in Aeries)
  ed: string; // EntryDate, ISO
  xd: string; // ExitDate, ISO, '' when active
}

/** One 504 plan (FOF). A blank Leave Date (ed) means the plan is active. A student can have more than one plan. */
export interface FofRec {
  sc: string;
  sn: number;
  /**
   * Plan number within the student, starting at 1 in date order. With sc and sn it links an accommodation (FAP) to its
   * plan. It plays the part of FOF.SQ (Seq): the user's Db Defs prints link FAP to FOF on ID and SQ. It is not a field here.
   */
  plan: number;
  mt: string; // Meeting Type
  sd: string; // Effective Date, ISO
  ed: string; // Leave Date, ISO, '' when active
  md: string; // Meeting Date, ISO
  rd: string; // Next Review Date, ISO
}

/** One contact (CON): a parent or guardian of a student. Phones and emails are invented and unusable. */
export interface ConRec {
  sc: string;
  sn: number;
  cd: string; // Record Type, P = parent/guardian
  rl: string; // Relation code
  em: string; // E-Mail, '' when none
  cp: string; // Cell Phone, '' when none
  tl: string; // Telephone, '' when none
  pc: string; // Primary Contact, Y or N
  or: number; // Contact Order, 1 first
}

/** One test score record (TST). Part 0 is the overall record. */
export interface TstRec {
  sc: string;
  sn: number;
  id: string; // TESTID, such as ELPAC
  pt: number; // Part, 0 = overall
  pl: number; // PerformLvl
  ss: number; // S/S, the scale score
  td: string; // Date Taken, ISO
}

/** One red flag (FLG). Only the fact that a flag exists is modeled; the practice data holds no health details. */
export interface FlgRec {
  sc: string;
  sn: number;
  tc: string; // Tbl (FLG.TC): the flagged table; MED, ATT or FEE in the practice data
  co: string; // Comment
}

/** One 504 accommodation (FAP). It belongs to one plan: the FOF record with the same school, student number and plan. */
export interface FapRec {
  sc: string;
  sn: number;
  plan: number; // the plan this accommodation belongs to (FAP.SQ in Aeries; internal here, not a field)
  cd: string; // Accommodation Code
  ac: string; // Accommodation Detail
}

/**
 * One discipline incident (ADS, Assertive Discipline). In Aeries ADS is keyed by Student ID (PID) and SQ, and keeps
 * every incident from every year and school, so a count for this year needs a date condition.
 */
export interface AdsRec {
  sc: string;
  sn: number;
  sq: number; // Seq: the incident's number within the student
  dt: string; // Date, ISO
  cd: string; // Code (an offense code from the SOC table)
  scl: string; // School where the incident happened
  gr: number; // Grade at the time
}

/** One disposition (DSP): a consequence of one incident. It links to its incident on Student ID and SQ. */
export interface DspRec {
  sc: string;
  sn: number;
  sq: number; // the incident's SQ
  sq1: number; // Seq: the disposition's number within the incident
  ds: string; // Disposition code
  dy: number; // Days
  dd: string; // Disposition date, ISO
  ed: string; // End date, ISO, '' when none
  st: string; // SuspTag: blank, as at CHS, which does not fill it
}

/** One language assessment record (LAC), at most one per student, keyed by Student ID. */
export interface LacRec {
  sc: string;
  sn: number;
  lt: string; // Long Term English Learner: Y or blank in this lab
  yel: number; // Years as EL in a US School
}

/** One program status record (PGMS), at most one per student, keyed by Student ID. */
export interface PgmsRec {
  sc: string;
  sn: number;
  p1: string; // 504 Accommodation Plan: Y or blank in this lab
  p6: string; // Homeless Program: Y or blank in this lab
}

/** One student-class record (SEC): which section a student is in. */
export interface SecRec {
  sc: string;
  sn: number;
  se: number; // Section number, unique within a school (matches MST.SE and GRD.SE)
  cn: string; // Course ID (SEC.CN), the section's course; links to CRS.CN
}

/** One master-schedule section (MST). */
export interface MstRec {
  sc: string;
  se: number;
  pd: number;
  cn: string;
  tn: number;
  sm: string; // Semester: Y (year-long), F (fall) or S (spring)
  rm: string; // Room
}

/** One course (CRS). */
export interface CrsRec {
  cn: string;
  co: string; // Course title
}

/**
 * One teacher (TCH). All values are invented. A teacher is identified by school code plus teacher number (TCH's key
 * fields are SC and TN in the user's Aeries Db Defs print for TCH, 12/11/2026). The lab has one school, 80.
 */
export interface TchRec {
  sc: string; // School
  tn: number;
  te: string; // Display name
  tf: string; // First Name
  tln: string; // Tchr Last Name
  em: string; // Email (invented, .invalid domain)
  id: number; // ID Number (links to STF.ID)
  rm: string; // Room
}

/** Everything a query can read. A bundle is one complete fictional data set. */
export interface Bundle {
  students: Dataset;
  grades: GradeRec[];
  att: AttRec[];
  sec?: SecRec[];
  mst?: MstRec[];
  crs?: CrsRec[];
  tch?: TchRec[];
  ahs?: AhsRow[];
  cse?: CseRec[];
  fof?: FofRec[];
  fap?: FapRec[];
  con?: ConRec[];
  tst?: TstRec[];
  flg?: FlgRec[];
  ads?: AdsRec[];
  dsp?: DspRec[];
  lac?: LacRec[];
  pgms?: PgmsRec[];
}

/** One result row before field selection: the student, plus the joined record when there is one. */
export interface Row {
  s: Student;
  g?: GradeRec;
  a?: AttRec;
  sec?: SecRec;
  m?: MstRec;
  c?: CrsRec;
  t?: TchRec;
  ah?: AhsRow;
  cs?: CseRec;
  fo?: FofRec;
  fp?: FapRec;
  co?: ConRec;
  ts?: TstRec;
  fl?: FlgRec;
  ad?: AdsRec;
  dp?: DspRec;
  lc?: LacRec;
  pm?: PgmsRec;
}

export interface FieldDef {
  table: TableCode;
  code: string;
  description: string; // as in the user's Aeries Db Defs prints
  type: FieldType;
  example: string;
  source: SourceTag; // source of the code + description
  typeNote: string; // how the lab simulates the type
  get: (r: Row) => string | number;
  /** Looks up the description of a code, for the ? suffix (CSE.DI?). */
  describe?: (v: string | number) => string;
}

export type DiagKind =
  | 'invalid-table'
  | 'unknown-field'
  | 'unqualified-field'
  | 'missing-value'
  | 'unsupported'
  | 'missing-space'
  | 'syntax'
  | 'bad-value'
  | 'empty'
  | 'info';

export interface Diagnostic {
  kind: DiagKind;
  severity: 'error' | 'info';
  /** Aeries wording is used only where a source documents it. */
  wording: 'Aeries wording' | 'Simulator wording';
  message: string;
  detail?: string;
  /** Index of the offending token, when known. */
  token?: number;
}

export type Op = '=' | '#' | '<' | '>' | '>=' | '<=' | ':' | ';';

export type DateFn = 'DAY' | 'MONTH' | 'YEAR' | 'YEARS';

export type FieldRef =
  | { kind: 'field'; field: FieldDef; label: string; describe?: boolean }
  | { kind: 'math'; node: MathNode; label: string }
  | { kind: 'special'; special: 'NM' | 'MI'; label: string }
  | { kind: 'datefn'; field: FieldDef; fn: DateFn; label: string };

/** A math expression after (( in a field list. Numbers written with a decimal point are decimals; the rest are whole numbers. */
export type MathNode =
  | { t: 'num'; v: number; dec: boolean }
  | { t: 'field'; field: FieldDef }
  | { t: 'op'; op: '+' | '-' | '*' | '/'; l: MathNode; r: MathNode };

export type Operand =
  | { kind: 'literal'; text: string; blank: boolean }
  | { kind: 'field'; field: FieldDef };

export type Cond =
  | { type: 'cmp'; left: FieldDef; op: Op; right: Operand }
  | { type: 'and'; items: Cond[] }
  | { type: 'or'; items: Cond[] };

export interface SortKey {
  ref: FieldRef;
  desc: boolean;
}

export interface Query {
  command: 'LIST' | 'TOTAL' | 'KEEP' | 'SKIP';
  /** The first table of the path: STU, MST, CRS or TCH. */
  table: TableCode;
  /** The related tables after the first table, in order (for example SEC MST CRS TCH). Empty for a one-table query. */
  tables: TableCode[];
  /** Set when a table relates to no table before it in the path (to is that table, from the one right before it). The query is valid but returns no data. */
  broken?: { from: TableCode; to: TableCode };
  fields: FieldRef[];
  by: SortKey[];
  cond?: Cond;
}

export interface ResultColumn {
  code: string;
  description: string;
  /** The column heading Aeries shows: the field description, numbered when it repeats (Extn, Extn1, Extn2). */
  heading: string;
  type: FieldType;
}

export interface ResultRow {
  /** School + student number of the student behind a LIST row (used by the Keep Students bar). */
  key?: string;
  /** Identity of the grade record behind a STU GRD LIST row: school, student, period, course, section. */
  rec?: string;
  cells: string[];
  sortKeys: (string | number)[];
}

export interface JoinInfo {
  /** The related tables in the path, and the last of them. */
  tables: TableCode[];
  table: TableCode;
  /** The words for the record the rows count, as in "12 grade records". */
  noun: 'grade' | 'attendance' | 'contact' | 'test' | 'class' | 'student' | 'section' | 'course' | 'teacher' | 'accommodation' | 'plan' | 'flag' | 'special education' | 'incident' | 'disposition' | 'combined';
  /** The first table of the path. */
  base: TableCode;
  /** What one row means, in plain words. */
  grain: string;
  records: number;
  students: number;
}

export interface ResultSet {
  command: 'LIST' | 'TOTAL';
  join?: JoinInfo;
  /** Code descriptions for codes that appear in the result (ATT.AL). */
  legend?: string[];
  /** A note on how Aeries would show this result differently. */
  note?: string;
  columns: ResultColumn[];
  rows: ResultRow[];
  includeInactive: boolean;
}

export interface RunOptions {
  includeInactive: boolean;
  /** Fixed "today" (ISO date) so date functions are identical on every reload. */
  today: string;
  data: Dataset;
  grades?: GradeRec[];
  att?: AttRec[];
  sec?: SecRec[];
  mst?: MstRec[];
  crs?: CrsRec[];
  tch?: TchRec[];
  ahs?: AhsRow[];
  cse?: CseRec[];
  fof?: FofRec[];
  fap?: FapRec[];
  con?: ConRec[];
  tst?: TstRec[];
  flg?: FlgRec[];
  ads?: AdsRec[];
  dsp?: DspRec[];
  lac?: LacRec[];
  pgms?: PgmsRec[];
  /** KEEP/SKIP practice mode: the students still in view. null or missing means no filters. */
  restrict?: ReadonlySet<string> | null;
}

export interface RunOutput {
  ok: boolean;
  diagnostics: Diagnostic[];
  result?: ResultSet;
}
