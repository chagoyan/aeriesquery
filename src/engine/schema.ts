import type { FieldDef, Row, SourceTag, TableCode } from './types';

/** Tables a query path may start with. In Aeries any table can come first; this lab simulates these four. */
export const BASES: TableCode[] = ['STU', 'MST', 'CRS', 'TCH'];

/** MM/DD/YYYY from the lab's internal ISO date. */
export function isoToUs(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  return `${m[2]}/${m[3]}/${m[1]}`;
}

/** Accepts M/D/YYYY or MM/DD/YYYY and returns ISO, or null. */
export function usToIso(us: string): string | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(us.trim());
  if (!m) return null;
  const mo = Number(m[1]);
  const d = Number(m[2]);
  const y = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return `${String(y).padStart(4, '0')}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

// The simulated STU fields. Codes and descriptions were first copied from the field picker on the user's own
// Aeries screen and are confirmed, with their data types, by the user's Aeries Db Defs print for STU (12/08/2026).
// Example values are invented.
export const STU_FIELDS: FieldDef[] = [
  { table: 'STU', code: 'SC', description: 'School', type: 'number', example: '80', source: 'Official', typeNote: 'Number (smallint): 80 (Coalinga High School), the lab\'s one school', get: (r: Row) => r.s.sc },
  { table: 'STU', code: 'SN', description: 'Student#', type: 'number', example: '1001', source: 'Official', typeNote: 'Number (int)', get: (r: Row) => r.s.sn },
  { table: 'STU', code: 'LN', description: 'Last Name', type: 'text', example: 'Carson', source: 'Official', typeNote: 'Text, up to 100 characters', get: (r: Row) => r.s.ln },
  { table: 'STU', code: 'FN', description: 'First Name', type: 'text', example: 'Brandon', source: 'Official', typeNote: 'Text, up to 100 characters', get: (r: Row) => r.s.fn },
  { table: 'STU', code: 'MN', description: 'Middle Name', type: 'text', example: 'Jo', source: 'Official', typeNote: 'Text, up to 100 characters', get: (r: Row) => r.s.mn },
  { table: 'STU', code: 'ID', description: 'Student ID', type: 'number', example: '701001', source: 'Official', typeNote: 'Number (int), fictional', get: (r: Row) => r.s.id },
  { table: 'STU', code: 'SX', description: 'Sex', type: 'text', example: 'M', source: 'Official', typeNote: 'Text, 1 character', get: (r: Row) => r.s.sx },
  { table: 'STU', code: 'GN', description: 'Gender', type: 'text', example: 'M', source: 'Official', typeNote: 'Text, 1 character; equals SX for every fictional student (Simulator-assumed)', get: (r: Row) => r.s.gn },
  { table: 'STU', code: 'GR', description: 'Grade', type: 'number', example: '9', source: 'Official', typeNote: 'Number (smallint), 9 to 12 here', get: (r: Row) => r.s.gr },
  { table: 'STU', code: 'BD', description: 'Birthdate', type: 'date', example: '12/04/2011', source: 'Official', typeNote: 'Date (datetime), written MM/DD/YYYY', get: (r: Row) => r.s.bd },
  { table: 'STU', code: 'PG', description: 'Parent/guardian', type: 'text', example: 'Sam Carson', source: 'Official', typeNote: 'Text, up to 50 characters', get: (r: Row) => r.s.pg },
  { table: 'STU', code: 'CU', description: 'Tchr Num', type: 'number', example: '12', source: 'Official', typeNote: 'Number (smallint); links to TCH.TN at the student\'s school. 0 means none', get: (r: Row) => r.s.cu },
  { table: 'STU', code: 'TG', description: 'Tag', type: 'text', example: '(blank)', source: 'Official', typeNote: 'Text, 1 character; blank = active, I = inactive (Simulator-assumed code)', get: (r: Row) => r.s.tg },
];

// Extra STU fields for Tier II queries. Codes, descriptions and types are from the user's Aeries Db Defs print for
// STU (12/08/2026). Values are invented. The LangFlu codes 1 to 4 are the ones the user's Aeries uses (12/11/2026); what
// each code means is Simulator-assumed (the usual Aeries meanings) until the user confirms them.
export const LF_CODES: Record<string, string> = { '1': 'English Only (EO)', '2': 'Initially Fluent English Proficient (IFEP)', '3': 'English Learner (EL)', '4': 'Reclassified Fluent English Proficient (RFEP)' };
export const STU_EXTRA_FIELDS: FieldDef[] = [
  { table: 'STU', code: 'LF', description: 'LangFlu', type: 'text', example: '1', source: 'Official', typeNote: 'Text, 1 character: 1, 2, 3 or 4, the codes in the user\'s Aeries. Their meanings (1 EO, 2 IFEP, 3 EL, 4 RFEP) are Simulator-assumed. Use LF? for the description', get: (r: Row) => r.s.lf, describe: (v) => LF_CODES[String(v)] ?? '' },
  { table: 'STU', code: 'SEM', description: 'StuEmail', type: 'text', example: 'brandon.carson@practice.invalid', source: 'Official', typeNote: 'Text, up to 255 characters; every address is invented and uses the .invalid domain', get: (r: Row) => r.s.sem },
  { table: 'STU', code: 'CNS', description: 'Counselor', type: 'number', example: '9101', source: 'Official', typeNote: 'Number (int): a staff number, not a name. Invented: 9101 for grades 9 and 10, 9102 for 11 and 12', get: (r: Row) => r.s.cns },
];

/** LIST STU with no fields: every simulated STU field, in the order Aeries lists them (Tchr Num, Tag, LangFlu, StuEmail, Counselor). */
export const LIST_STU_FIELDS: FieldDef[] = [...STU_FIELDS, ...STU_EXTRA_FIELDS];

export const FIELD_BY_CODE: Record<string, FieldDef> = Object.fromEntries(STU_FIELDS.map((f) => [f.code, f]));

/**
 * The grading periods, in order. Grading period n stores its mark in GRD field Mn, for every class: a spring class's
 * marks start at M6 (3rd Prg), and its M1 to M5 stay blank. Names and order are from the user's Aeries (12/11/2026); the
 * user confirmed M1 to M10 exist (M11 does not) and that spring classes have a blank M1 and grades in M6. Posted means
 * posted by the lab's today, 12/05/2026 (from the CHS 2026-27 grade reporting schedule).
 */
export const GRADING_PERIODS: { field: string; name: string; posted: boolean }[] = [
  { field: 'M1', name: '1st Prg', posted: true },
  { field: 'M2', name: '1st Qtr', posted: true },
  { field: 'M3', name: '2nd Prg', posted: true },
  { field: 'M4', name: '2nd Qtr', posted: false },
  { field: 'M5', name: '1st Sem', posted: false },
  { field: 'M6', name: '3rd Prg', posted: false },
  { field: 'M7', name: '3rd Qtr', posted: false },
  { field: 'M8', name: '4th Prg', posted: false },
  { field: 'M9', name: '4th Qtr', posted: false },
  { field: 'M10', name: '2nd Sem', posted: false },
];

/** The marks in the user's Aeries (GRD.M1 values, 12/11/2026), plus blank. F and F- are both failing marks. */
export const MARKS = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'D-', 'F', 'F-', 'IP'];

function markGet(n: number): (r: Row) => string {
  if (n === 1) return (r: Row) => r.g!.m1;
  if (n === 2) return (r: Row) => r.g!.m2;
  if (n === 3) return (r: Row) => r.g!.m3;
  return () => '';
}

// GRD fields: codes, descriptions and types are from the user's Aeries Db Defs print for GRD (Grade Reporting Data,
// 12/11/2026); the descriptions Mark3 to Mark10 are assumed to follow Mark1 and Mark2. Every value is invented. ATT codes,
// descriptions and types are from the user's Db Defs print for ATT (12/11/2026); the dates and codes in the practice data
// are invented.
export const GRD_FIELDS: FieldDef[] = [
  { table: 'GRD', code: 'PD', description: 'Period', type: 'number', example: '2', source: 'Official', typeNote: 'Number (smallint), 1 to 8 here (8 = after-school athletics only)', get: (r: Row) => r.g!.pd },
  { table: 'GRD', code: 'CN', description: 'Course#', type: 'text', example: '2210', source: 'Official', typeNote: 'Text, up to 6 characters (varchar); links to CRS.CN. Invented course numbers', get: (r: Row) => r.g!.cn },
  { table: 'GRD', code: 'TN', description: 'Teacher#', type: 'number', example: '31', source: 'Official', typeNote: 'Number (smallint); links to TCH.TN at the class\'s school. 0 is a placeholder teacher', get: (r: Row) => r.g!.tn },
  { table: 'GRD', code: 'SE', description: 'Section#', type: 'number', example: '15', source: 'Official', typeNote: 'Number (smallint); links to MST.SE at the same school', get: (r: Row) => r.g!.se },
  ...GRADING_PERIODS.map((p, i): FieldDef => ({
    table: 'GRD',
    code: p.field,
    description: `Mark${i + 1}`,
    type: 'text',
    example: p.posted ? (['C+', 'A-', 'B'][i] ?? '') : '(blank)',
    source: 'Official',
    typeNote:
      `Text, up to 3 characters (nvarchar): the mark for ${p.name}, grading period ${i + 1}. ` +
      (p.posted
        ? i === 2
          ? 'The latest grading period posted by the lab\'s today. Blank for spring classes'
          : 'Posted. Blank for spring classes, whose marks start at M6'
        : 'Not posted yet on the lab\'s today, so blank in the practice data'),
    get: markGet(i + 1),
  })),
];

export const ATT_FIELDS: FieldDef[] = [
  { table: 'ATT', code: 'DT', description: 'Date', type: 'date', example: '11/16/2026', source: 'Official', typeNote: 'Date (datetime), written MM/DD/YYYY', get: (r: Row) => r.a!.dt },
  { table: 'ATT', code: 'AL', description: 'All day', type: 'text', example: 'U', source: 'Official', typeNote: 'Text, 1 character (varchar): the all-day code from the school\'s ABS list (ABS SC, CD links to ATT SC, AL). Period codes A0 to A9 (Per0 to Per9) are not simulated', get: (r: Row) => r.a!.al, describe: (v) => ABS_CODES.find((c) => c.code === String(v))?.description ?? '' },
];

// SEC, MST, CRS and TCH. Codes, descriptions and types are from the user's Aeries Db Defs prints for each table
// (12/11/2026). School codes are smallint in Aeries; the lab keeps them as text, as it does STU.SC. MST.SM values
// Y, F and S are confirmed by the user's Aeries (12/11/2026). Every value in the practice data is invented.
export const SEC_FIELDS: FieldDef[] = [
  { table: 'SEC', code: 'SC', description: 'School', type: 'number', example: '80', source: 'Official', typeNote: 'Number (smallint): 80 (Coalinga High School), the lab\'s one school. Links to STU.SC and MST.SC', get: (r: Row) => r.sec!.sc },
  { table: 'SEC', code: 'SN', description: 'Student#', type: 'number', example: '1001', source: 'Official', typeNote: 'Number (int); links to STU.SN', get: (r: Row) => r.sec!.sn },
  { table: 'SEC', code: 'SE', description: 'Section#', type: 'number', example: '15', source: 'Official', typeNote: 'Number (smallint); links to MST.SE at the same school', get: (r: Row) => r.sec!.se },
  { table: 'SEC', code: 'CN', description: 'Course ID', type: 'text', example: '2210', source: 'Official', typeNote: 'Text, up to 6 characters (varchar): the section\'s course; links to CRS.CN', get: (r: Row) => r.sec!.cn },
];

export const MST_FIELDS: FieldDef[] = [
  { table: 'MST', code: 'SC', description: 'School', type: 'number', example: '80', source: 'Official', typeNote: 'Number (smallint): 80 (Coalinga High School), the lab\'s one school', get: (r: Row) => r.m!.sc },
  { table: 'MST', code: 'SE', description: 'Section#', type: 'number', example: '15', source: 'Official', typeNote: 'Number (smallint); school plus section identifies a section', get: (r: Row) => r.m!.se },
  { table: 'MST', code: 'CN', description: 'Course#', type: 'text', example: '2210', source: 'Official', typeNote: 'Text, up to 6 characters (varchar); links to CRS.CN', get: (r: Row) => r.m!.cn },
  { table: 'MST', code: 'TN', description: 'Teacher#', type: 'number', example: '31', source: 'Official', typeNote: 'Number (smallint); links to TCH.TN at the same school', get: (r: Row) => r.m!.tn },
  { table: 'MST', code: 'PD', description: 'Period', type: 'number', example: '2', source: 'Official', typeNote: 'Number (smallint), 1 to 8 here', get: (r: Row) => r.m!.pd },
  { table: 'MST', code: 'SM', description: 'Semester', type: 'text', example: 'Y', source: 'Official', typeNote: 'Text, 1 character: Y, F or S, the values the user\'s Aeries uses (12/11/2026). Y is year-long, F fall and S spring (confirmed by the user). Which course gets which value is invented', get: (r: Row) => r.m!.sm },
  { table: 'MST', code: 'RM', description: 'Room#', type: 'text', example: '113', source: 'Official', typeNote: 'Text, up to 6 characters (varchar). Invented rooms', get: (r: Row) => r.m!.rm },
];

export const CRS_FIELDS: FieldDef[] = [
  { table: 'CRS', code: 'CN', description: 'Course ID', type: 'text', example: '2210', source: 'Official', typeNote: 'Text, up to 6 characters (varchar). Invented course numbers', get: (r: Row) => r.c!.cn },
  { table: 'CRS', code: 'CO', description: 'Course title', type: 'text', example: 'Algebra 1', source: 'Official', typeNote: 'Text, up to 30 characters (nvarchar)', get: (r: Row) => r.c!.co },
];

export const TCH_FIELDS: FieldDef[] = [
  { table: 'TCH', code: 'SC', description: 'School', type: 'number', example: '80', source: 'Official', typeNote: 'Number (smallint): 80 (Coalinga High School), the lab\'s one school. School plus teacher number identifies a teacher', get: (r: Row) => r.t!.sc },
  { table: 'TCH', code: 'TN', description: 'Teacher#', type: 'number', example: '31', source: 'Official', typeNote: 'Number (smallint)', get: (r: Row) => r.t!.tn },
  { table: 'TCH', code: 'TE', description: 'Teacher name', type: 'text', example: 'Ms. Elm', source: 'Official', typeNote: 'Text, up to 30 characters (nvarchar); the display name', get: (r: Row) => r.t!.te },
  { table: 'TCH', code: 'TF', description: 'First Name', type: 'text', example: 'Elena', source: 'Official', typeNote: 'Text, up to 20 characters (nvarchar). Invented', get: (r: Row) => r.t!.tf },
  { table: 'TCH', code: 'TLN', description: 'Tchr Last Name', type: 'text', example: 'Elm', source: 'Official', typeNote: 'Text, up to 50 characters (varchar). Invented', get: (r: Row) => r.t!.tln },
  { table: 'TCH', code: 'EM', description: 'Email', type: 'text', example: 'elm@practice.invalid', source: 'Official', typeNote: 'Text, up to 255 characters (varchar); every address is invented and uses the .invalid domain', get: (r: Row) => r.t!.em },
  { table: 'TCH', code: 'ID', description: 'ID Number', type: 'number', example: '9031', source: 'Official', typeNote: 'Number (int); links to the staff record (STF.ID). Invented', get: (r: Row) => r.t!.id },
  { table: 'TCH', code: 'RM', description: 'Room', type: 'text', example: '113', source: 'Official', typeNote: 'Text, up to 6 characters (varchar). Invented rooms', get: (r: Row) => r.t!.rm },
];

// AHS, IDN, CSE, FOF, FAP. Codes come from the field lists Manuel supplied and from Aeries example queries (Attendance,
// Special Education queries). AHS, CSE, FOF and FAP descriptions and types are from the user's Aeries Db Defs prints
// (12/11/2026). All values, and the DI, MT and CD code lists, are invented.
export const DISABILITY: Record<string, string> = { '250': 'Speech or language impairment', '280': 'Other health impairment', '290': 'Orthopedic impairment', '310': 'Specific learning disability' };
export const MEETING_TYPES: Record<string, string> = { I: 'Initial', A: 'Annual', R: 'Review' };
export const ACCOMMODATIONS: Record<string, string> = { '01': 'Extended time', '02': 'Preferential seating', '03': 'Breaks as needed', '04': 'Copy of notes' };

export const AHS_FIELDS: FieldDef[] = [
  { table: 'AHS', code: 'YR', description: 'Year', type: 'text', example: '2026-2027', source: 'Official', typeNote: 'Text, up to 9 characters (varchar), written "2026-2027" in queries', get: (r: Row) => r.ah!.yr },
  { table: 'AHS', code: 'SCL', description: 'School', type: 'number', example: '80', source: 'Official', typeNote: 'Number (smallint): 80 (Coalinga High School), the lab\'s one school', get: (r: Row) => r.ah!.scl },
  { table: 'AHS', code: 'EN', description: 'Enrolled', type: 'number', example: '76', source: 'Official', typeNote: 'Number (smallint): days enrolled, the denominator of an attendance percent', get: (r: Row) => r.ah!.en },
  { table: 'AHS', code: 'PR', description: 'Present', type: 'number', example: '70', source: 'Official', typeNote: 'Number (smallint): days present', get: (r: Row) => r.ah!.pr },
  { table: 'AHS', code: 'AB', description: 'Absences', type: 'number', example: '6', source: 'Official', typeNote: 'Number (smallint); EN minus PR in this lab', get: (r: Row) => r.ah!.ab },
  { table: 'AHS', code: 'AE', description: 'Excused', type: 'number', example: '5', source: 'Official', typeNote: 'Number (smallint): excused absences', get: (r: Row) => r.ah!.ae },
  { table: 'AHS', code: 'AU', description: 'Unexcused', type: 'number', example: '1', source: 'Official', typeNote: 'Number (smallint): unexcused absences', get: (r: Row) => r.ah!.au },
  { table: 'AHS', code: 'TD', description: 'Tardies', type: 'number', example: '3', source: 'Official', typeNote: 'Number (smallint)', get: (r: Row) => r.ah!.td },
  { table: 'AHS', code: 'SU', description: 'Days of Suspension', type: 'number', example: '0', source: 'Official', typeNote: 'Number (smallint)', get: (r: Row) => r.ah!.su },
];

export const CSE_FIELDS: FieldDef[] = [
  { table: 'CSE', code: 'DI', description: 'Disability', type: 'number', example: '310', source: 'Official', typeNote: 'A code of up to 3 characters (varchar in Aeries). The lab compares it as a number, as SQL Server does in IF CSE.DI > 0. Invented values; use DI? for the description', get: (r: Row) => r.cs!.di, describe: (v) => DISABILITY[String(v)] ?? '' },
  { table: 'CSE', code: 'ED', description: 'EntryDate', type: 'date', example: '09/17/2023', source: 'Official', typeNote: 'Date (datetime)', get: (r: Row) => r.cs!.ed },
  { table: 'CSE', code: 'XD', description: 'ExitDate', type: 'date', example: '(blank)', source: 'Official', typeNote: 'Date (datetime); blank while the record is active. Test it with = NULL', get: (r: Row) => r.cs!.xd },
];

export const FOF_FIELDS: FieldDef[] = [
  { table: 'FOF', code: 'MT', description: 'Meeting Type', type: 'text', example: 'A', source: 'Official', typeNote: 'Text, up to 6 characters (nvarchar). The values I, A and R are Simulator-assumed. Use MT? for the description', get: (r: Row) => r.fo!.mt, describe: (v) => MEETING_TYPES[String(v)] ?? '' },
  { table: 'FOF', code: 'SD', description: 'Effective Date', type: 'date', example: '10/02/2025', source: 'Official', typeNote: 'Date (datetime); when the 504 plan starts', get: (r: Row) => r.fo!.sd },
  { table: 'FOF', code: 'ED', description: 'Leave Date', type: 'date', example: '(blank)', source: 'Official', typeNote: 'Date (datetime); blank while the 504 plan is active', get: (r: Row) => r.fo!.ed },
  { table: 'FOF', code: 'MD', description: 'Meeting Date', type: 'date', example: '10/02/2025', source: 'Official', typeNote: 'Date (datetime)', get: (r: Row) => r.fo!.md },
  { table: 'FOF', code: 'RD', description: 'Next Review Date', type: 'date', example: '10/02/2026', source: 'Official', typeNote: 'Date (datetime)', get: (r: Row) => r.fo!.rd },
];

export const FAP_FIELDS: FieldDef[] = [
  { table: 'FAP', code: 'CD', description: 'Accommodation Code', type: 'text', example: '01', source: 'Official', typeNote: 'Text, up to 6 characters (varchar). Invented codes; use CD? for the description', get: (r: Row) => r.fp!.cd, describe: (v) => ACCOMMODATIONS[String(v)] ?? '' },
  { table: 'FAP', code: 'AC', description: 'Accommodation Detail', type: 'text', example: 'Extended time on tests', source: 'Official', typeNote: 'Text, any length (nvarchar max)', get: (r: Row) => r.fp!.ac },
];

export const CON_FIELDS: FieldDef[] = [
  { table: 'CON', code: 'CD', description: 'Record Type', type: 'text', example: 'P', source: 'Official', typeNote: 'Text, up to 2 characters (varchar). P = Parent/Guardian is a Simulator-assumed code', get: (r: Row) => r.co!.cd },
  { table: 'CON', code: 'RL', description: 'Relation', type: 'text', example: 'M', source: 'Official', typeNote: 'Text, up to 2 characters (varchar): a code from a code table (invented: M, F, G). Use RL? for the description', get: (r: Row) => r.co!.rl, describe: (v) => RELATIONSHIPS[String(v)] ?? '' },
  { table: 'CON', code: 'EM', description: 'E-Mail', type: 'text', example: 'parent.rivera3@practice.invalid', source: 'Official', typeNote: 'Text, up to 255 characters (varchar); blank when the contact has no email. Every address is invented and uses the .invalid domain', get: (r: Row) => r.co!.em },
  { table: 'CON', code: 'CP', description: 'Cell Phone', type: 'text', example: '555-0003', source: 'Official', typeNote: 'Text, up to 10 characters (varchar); blank when none. Invented numbers', get: (r: Row) => r.co!.cp },
  { table: 'CON', code: 'TL', description: 'Telephone', type: 'text', example: '555-1003', source: 'Official', typeNote: 'Text, up to 10 characters (varchar); blank when none. Invented numbers', get: (r: Row) => r.co!.tl },
  { table: 'CON', code: 'PC', description: 'Primary Contact', type: 'text', example: 'Y', source: 'Official', typeNote: 'Text, 1 character (varchar): Y or N', get: (r: Row) => r.co!.pc },
  { table: 'CON', code: 'OR', description: 'Contact Order', type: 'number', example: '1', source: 'Official', typeNote: 'Number (smallint); 1 is the first contact', get: (r: Row) => r.co!.or },
];

export const TST_FIELDS: FieldDef[] = [
  { table: 'TST', code: 'ID', description: 'TESTID', type: 'text', example: 'ELPAC', source: 'Official', typeNote: 'Text, up to 8 characters (varchar); ELPAC for the Summative ELPAC. The lab also has CAASPP records', get: (r: Row) => r.ts!.id },
  { table: 'TST', code: 'PT', description: 'Part', type: 'number', example: '0', source: 'Official', typeNote: 'Number (smallint); 0 is the overall record, 3 to 6 are the ELPAC parts', get: (r: Row) => r.ts!.pt },
  { table: 'TST', code: 'PL', description: 'PerformLvl', type: 'number', example: '3', source: 'Official', typeNote: 'Number (money, so it can hold decimals); ELPAC overall level 1 to 4', get: (r: Row) => r.ts!.pl },
  { table: 'TST', code: 'SS', description: 'S/S', type: 'number', example: '1520', source: 'Official', typeNote: 'Number (smallint): the scale score. Invented values', get: (r: Row) => r.ts!.ss },
  { table: 'TST', code: 'TD', description: 'Date Taken', type: 'date', example: '04/10/2026', source: 'Official', typeNote: 'Date (datetime)', get: (r: Row) => r.ts!.td },
];

export const FLG_FIELDS: FieldDef[] = [
  { table: 'FLG', code: 'TC', description: 'Tbl', type: 'text', example: 'MED', source: 'Official', typeNote: 'Text, up to 4 characters (varchar): the table the flag is on. The user\'s Aeries uses ADS, ATT, CNF, CON, DOC, FEE, IMM, MED, MHS, MNO, PGM, RAL, SEC, STU and VIS. The practice data has MED (medical alert), ATT and FEE flags', get: (r: Row) => r.fl!.tc },
  { table: 'FLG', code: 'CO', description: 'Comment', type: 'text', example: '(blank)', source: 'Official', typeNote: 'Text, any length (nvarchar max); always blank in the practice data', get: (r: Row) => r.fl!.co },
];

export const RELATIONSHIPS: Record<string, string> = { M: 'Mother', F: 'Father', G: 'Guardian' };

// ADS, DSP, LAC and PGMS. Codes, descriptions and types are from the Db Defs screens of the user's Aeries (12/11/2026).
// Every value is invented. The offense codes, and Y as the value of Long Term English Learner, 504 Accommodation Plan
// and Homeless Program, are Simulator-assumed until the user's counts show the real ones. The disposition codes are
// CHS's own, and SUS is a suspension; CHS leaves SuspTag blank (the user's counts and checks, 12/11/2026).
export const OFFENSE_CODES: Record<string, string> = { '01': 'Disruption or defiance', '02': 'Fighting', '03': 'Profanity', '04': 'Tobacco or vaping', '05': 'Theft', '06': 'Bullying' };
/**
 * CHS's disposition codes (DSP.DS values since 08/13/2026) and their descriptions, from the user's Aeries (12/11/2026).
 */
export const DISPOSITIONS: Record<string, string> = {
  'ACT-P': 'Accountability Project',
  ARR: 'Arrested',
  BhvAca: 'Behavior Academy/Social Skills',
  CAMBEA: 'Campus Beautification',
  COU: 'Counseled',
  INT: 'Inactivity List',
  PC: 'Parent Conference',
  PN: 'Parent Notification',
  RP: 'Released to Parent',
  SS: 'Saturday School',
  SUS: 'Suspension',
  WARN: 'Warning',
};
/** The disposition code CHS uses for a suspension (the user, 12/11/2026). */
export const SUSPENSION = 'SUS';
/** The school code of another school in the practice data (invented), for incidents from before a student came to CHS. */
export const OTHER_SCHOOL = '60';
/** The first day of the 2026-2027 school year at CHS (grade reporting schedule). */
export const FIRST_DAY = '2026-08-13';

export const ADS_FIELDS: FieldDef[] = [
  { table: 'ADS', code: 'SQ', description: 'Seq', type: 'number', example: '1', source: 'Official', typeNote: 'Number (smallint): the incident\'s number within the student. With PID (the Student ID) it identifies the incident; DSP links to ADS on PID and SQ', get: (r: Row) => r.ad!.sq },
  { table: 'ADS', code: 'DT', description: 'Date', type: 'date', example: '10/14/2026', source: 'Official', typeNote: 'Date (datetime). ADS keeps incidents from every year, so a count for this school year needs IF ADS.DT >= 08/13/2026, the first day of school', get: (r: Row) => r.ad!.dt },
  { table: 'ADS', code: 'CD', description: 'Code', type: 'text', example: '01', source: 'Official', typeNote: 'Text, up to 2 characters (varchar): the offense code, which links to the SOC table on CD. The codes here are invented. Use CD? for the description', get: (r: Row) => r.ad!.cd, describe: (v) => OFFENSE_CODES[String(v)] ?? '' },
  { table: 'ADS', code: 'SCL', description: 'School', type: 'number', example: '80', source: 'Official', typeNote: `Number (smallint): the school where the incident happened. 80 is Coalinga High School; ${OTHER_SCHOOL} is an invented code for another school`, get: (r: Row) => r.ad!.scl },
  { table: 'ADS', code: 'GR', description: 'Grade', type: 'number', example: '10', source: 'Official', typeNote: 'Number (smallint): the student\'s grade when the incident happened', get: (r: Row) => r.ad!.gr },
];

export const DSP_FIELDS: FieldDef[] = [
  { table: 'DSP', code: 'SQ', description: 'Seq', type: 'number', example: '1', source: 'Official', typeNote: 'Number (smallint): the SQ of the incident (ADS.SQ) this disposition belongs to', get: (r: Row) => r.dp!.sq },
  { table: 'DSP', code: 'SQ1', description: 'Seq', type: 'number', example: '1', source: 'Official', typeNote: 'Number (smallint): the disposition\'s number within the incident', get: (r: Row) => r.dp!.sq1 },
  { table: 'DSP', code: 'DS', description: 'Disposition', type: 'text', example: 'SUS', source: 'Official', typeNote: 'Text, up to 20 characters (varchar): the disposition code. The codes are CHS\'s own: ACT-P, ARR, BhvAca, CAMBEA, COU, INT, PC, PN, RP, SS, SUS and WARN. SUS is a suspension, so DSP.DS = SUS finds suspensions. Use DS? for the description, such as Suspension or Saturday School (SS)', get: (r: Row) => r.dp!.ds, describe: (v) => DISPOSITIONS[String(v)] ?? '' },
  { table: 'DSP', code: 'DY', description: 'Days', type: 'number', example: '2', source: 'Official', typeNote: 'Number (money, so it can hold decimals): the days of the disposition, such as suspension days. 0 when it has none', get: (r: Row) => r.dp!.dy },
  { table: 'DSP', code: 'DD', description: 'Disposition date', type: 'date', example: '10/15/2026', source: 'Official', typeNote: 'Date (datetime)', get: (r: Row) => r.dp!.dd },
  { table: 'DSP', code: 'ED', description: 'End date', type: 'date', example: '10/16/2026', source: 'Official', typeNote: 'Date (datetime); blank when the disposition has no end date', get: (r: Row) => r.dp!.ed },
  { table: 'DSP', code: 'ST', description: 'SuspTag', type: 'text', example: '" "', source: 'Official', typeNote: 'Text, 1 character (varchar). Blank on every disposition: CHS does not fill SuspTag, so find suspensions with DSP.DS = SUS', get: (r: Row) => r.dp!.st },
];

export const LAC_FIELDS: FieldDef[] = [
  { table: 'LAC', code: 'LT', description: 'Long Term English Learner', type: 'text', example: 'Y', source: 'Official', typeNote: 'Text, 1 character (varchar). Y for a long-term English learner and blank otherwise is Simulator-assumed', get: (r: Row) => r.lc!.lt },
  { table: 'LAC', code: 'YEL', description: 'Years as EL in a US School', type: 'number', example: '7', source: 'Official', typeNote: 'Number (smallint). Invented values', get: (r: Row) => r.lc!.yel },
];

export const PGMS_FIELDS: FieldDef[] = [
  { table: 'PGMS', code: 'P1', description: '504 Accommodation Plan', type: 'text', example: 'Y', source: 'Official', typeNote: 'Text, up to 10 characters (varchar). Y for a student in the program and blank otherwise is Simulator-assumed', get: (r: Row) => r.pm!.p1 },
  { table: 'PGMS', code: 'P6', description: 'Homeless Program', type: 'text', example: 'Y', source: 'Official', typeNote: 'Text, up to 10 characters (varchar): McKinney-Vento. Y for a student in the program and blank otherwise is Simulator-assumed', get: (r: Row) => r.pm!.p6 },
];

export const FIELDS_BY_TABLE: Record<TableCode, FieldDef[]> = {
  STU: [...STU_FIELDS, ...STU_EXTRA_FIELDS],
  GRD: GRD_FIELDS,
  ATT: ATT_FIELDS,
  SEC: SEC_FIELDS,
  MST: MST_FIELDS,
  CRS: CRS_FIELDS,
  TCH: TCH_FIELDS,
  AHS: AHS_FIELDS,
  IDN: [],
  CSE: CSE_FIELDS,
  FOF: FOF_FIELDS,
  FAP: FAP_FIELDS,
  CON: CON_FIELDS,
  TST: TST_FIELDS,
  FLG: FLG_FIELDS,
  ADS: ADS_FIELDS,
  DSP: DSP_FIELDS,
  LAC: LAC_FIELDS,
  PGMS: PGMS_FIELDS,
};

export function lookupField(table: TableCode, code: string): FieldDef | undefined {
  return FIELDS_BY_TABLE[table]?.find((f) => f.code === code);
}

/** Absence codes (ABS table) copied from the user's own Aeries. Which codes count as absences is an ABS setting that the lab does not model. */
export const ABS_CODES: { code: string; description: string; abbr: string }[] = [
  ['1', 'Pres Syn', 'PS'], ['2', 'Pres Asyn', 'PA'], ['3', '19-Q', '19Q'], ['4', 'Connect', 'CON'], ['5', 'In-Person', 'IP'],
  ['A', 'Unverified', 'UNV'], ['B', 'UNV/INDSTU', 'UVS'], ['C', 'VER/INDSTU', 'VIS'], ['D', 'DR Note', 'DRN'], ['E', 'TmpNotEnr', 'TNE'],
  ['F', 'Pend Expul', 'PEX'], ['G', 'H/H UNX', 'HUX'], ['H', 'H/H EX', 'HEX'], ['I', 'Illness', 'ILL'], ['J', 'TdySatCrdt', 'TSC'],
  ['K', 'Tardy Exc', 'TEX'], ['L', 'Tardy +30', 'T30'], ['M', 'Sat School', 'SAS'], ['N', 'IS Studies', 'ISS'], ['O', 'Other', 'OTH'],
  ['P', 'Pass', 'PAS'], ['Q', 'Unv+3dys', 'UNV'], ['R', 'Truant', 'TRU'], ['S', 'Suspended', 'SUS'], ['T', 'Tardy', 'TAR'],
  ['U', 'Unexcused', 'UEX'], ['V', 'Activity', 'ACT'], ['X', 'Excused', 'EXC'],
].map(([code, description, abbr]) => ({ code, description, abbr }));

export interface TableDef {
  code: string;
  description: string;
  simulated: boolean;
  /** Whether the table links to STU directly (Db Defs). Informational: paths follow RELATED. */
  relatedToStu: boolean;
  source: SourceTag;
  note: string;
}

// Table codes and descriptions are the names in the user's Aeries table list (Db Defs Table List, 12/11/2026), which
// the Query screen's TABLES panel also shows (user screenshots).
export const TABLES: TableDef[] = [
  { code: 'STU', description: 'Student Data', simulated: true, relatedToStu: false, source: 'Official', note: 'Simulated' },
  { code: 'ABS', description: 'Absence Codes', simulated: false, relatedToStu: false, source: 'Official', note: 'Not simulated. Its codes are listed in the Reference tab' },
  { code: 'ATT', description: 'Attendance Data', simulated: true, relatedToStu: true, source: 'Official', note: 'Simulated as a related table after STU' },
  { code: 'GRD', description: 'Grade Reporting Data', simulated: true, relatedToStu: true, source: 'Official', note: 'Simulated as a related table after STU' },
  { code: 'SEC', description: 'Sections (Student Class Schedules)', simulated: true, relatedToStu: true, source: 'Official', note: 'Student schedule: links a student to a master schedule section' },
  { code: 'MST', description: 'Master Schedule', simulated: true, relatedToStu: false, source: 'Official', note: 'Sections: period, course, teacher, term. Follows SEC or GRD, or starts a path' },
  { code: 'CRS', description: 'Courses', simulated: true, relatedToStu: false, source: 'Official', note: 'Course titles. Follows MST, GRD or SEC, or starts a path' },
  { code: 'TCH', description: 'Teachers', simulated: true, relatedToStu: true, source: 'Official', note: 'Teacher name and email. A teacher is school code plus teacher number; Db Defs confirms STU TCH links on TCH.SC = STU.SC and TCH.TN = STU.CU, and MST TCH and GRD TCH on SC and TN. Follows STU (the student\'s teacher number, STU.CU, at the student\'s school), MST or GRD (the class teacher at that class\'s school), or starts a path' },
  { code: 'AHS', description: 'Attendance History Summary', simulated: true, relatedToStu: true, source: 'Official', note: 'Yearly attendance totals. Follows STU or IDN. Linked by Student ID (AHS.ID = STU.ID, from Db Defs); a row is one student, year and school' },
  { code: 'IDN', description: 'Student ID Numbers', simulated: true, relatedToStu: true, source: 'Official', note: 'Links to the student by Student ID (IDN.ID = STU.ID, from Db Defs). Its own fields (ID Number, names, Birthdate, State ID ...) are not simulated. Aeries example queries put it before CSE (STU IDN CSE); AHS, FOF, CON, TST, FLG, ADS, LAC and PGMS can follow it too' },
  { code: 'CSE', description: 'Special Education Data', simulated: true, relatedToStu: true, source: 'Official', note: 'Special education records, one per student (CSE.ID, the Student ID, is its key in Db Defs). Follows STU or IDN (both link on Student ID)' },
  { code: 'FOF', description: '504 Plans', simulated: true, relatedToStu: true, source: 'Official', note: '504 plans. Follows STU or IDN, linked by Student ID (FOF.ID = STU.ID, from Db Defs)' },
  { code: 'FAP', description: '504 Accommodation Plans', simulated: true, relatedToStu: false, source: 'Official', note: '504 accommodations. Follows FOF; each accommodation belongs to one plan. Db Defs links FAP to FOF on ID and SQ (Student ID and plan sequence); the lab keeps the plan sequence internal, not as a field' },
  { code: 'CON', description: 'Contacts', simulated: true, relatedToStu: true, source: 'Official', note: 'Parents and guardians: email, phones, primary contact. Follows STU or IDN, linked by Student ID (CON.PID = STU.ID, from Db Defs)' },
  { code: 'TST', description: 'Test Scores', simulated: true, relatedToStu: true, source: 'Official', note: 'Test records such as the Summative ELPAC (TST.ID = ELPAC, TST.PT = 0, level in TST.PL). Follows STU or IDN, linked by Student ID (TST.PID = STU.ID, from Db Defs)' },
  { code: 'FLG', description: 'Red Flag Table', simulated: true, relatedToStu: true, source: 'Official', note: 'Red flags (one flagged table per row). Follows STU or IDN, linked by Student ID (FLG.PID = STU.ID, from Db Defs). FLG.TC names the flagged table; the practice flags are MED (medical), ATT and FEE. Whether a MED flag is the right health Y/N is a guess' },
  { code: 'ADS', description: 'Assertive Discipline', simulated: true, relatedToStu: true, source: 'Official', note: 'Discipline incidents, one row per incident. Follows STU or IDN, linked by Student ID (ADS.PID = STU.ID, from Db Defs). It keeps every year and school, so filter on ADS.DT and ADS.SCL. DSP follows it' },
  { code: 'DSP', description: 'Disposition Table', simulated: true, relatedToStu: false, source: 'Official', note: 'Dispositions: the consequences of an incident, one row each. Follows ADS, linked on PID and SQ (from Db Defs). At CHS a suspension is the code DSP.DS = SUS; SuspTag (DSP.ST) is blank' },
  { code: 'LAC', description: 'Language Assessment', simulated: true, relatedToStu: true, source: 'Official', note: 'Language assessment, one record per student, linked by Student ID (LAC.ID = STU.ID, from Db Defs). Only students who were assessed have one here. LAC.LT is the Long Term English Learner flag' },
  { code: 'PGMS', description: 'Program and Authorization Status', simulated: true, relatedToStu: true, source: 'Official', note: 'Program status, one record per student, linked by Student ID (PGMS.ID = STU.ID, from Db Defs). P1 is 504 Accommodation Plan and P6 Homeless Program (McKinney-Vento). Only students with a program status have one here (Simulator-assumed)' },
  // Real tables from the Beginning Query examples (LIST COL ..., LIST LOC ... and so on). They are listed so that naming
  // one says "not simulated" instead of "Invalid table code".
  { code: 'COL', description: 'Colleges', simulated: false, relatedToStu: false, source: 'Official', note: 'Not simulated. Beginning Query example: LIST COL ID NM AD CY ST ZC TL CD ZX AT' },
  { code: 'LOC', description: 'Location Data (Schools)', simulated: false, relatedToStu: false, source: 'Official', note: 'Not simulated. Beginning Query example: LIST LOC CD NM AD CY ST ZC AC TL LO HI' },
  { code: 'LKR', description: 'Lockers', simulated: false, relatedToStu: false, source: 'Official', note: 'Not simulated. Beginning Query example: LIST LKR LK CM SN C1 C2 C3 C4 C5 SE' },
  { code: 'EMP', description: 'Employers (Work Permits)', simulated: false, relatedToStu: false, source: 'Official', note: 'Not simulated. Beginning Query example: LIST EMP CD NM AD CY ST ZC ZX TL' },
  { code: 'REQ', description: 'Graduation Requirements', simulated: false, relatedToStu: false, source: 'Official', note: 'Not simulated. Beginning Query example: LIST REQ CD SA C1 C2 C3 C4 GRT' },
  { code: 'CTL', description: 'Testing Control Table', simulated: false, relatedToStu: false, source: 'Official', note: 'Not simulated. Beginning Query example: LIST CTL ID PT NM A1 GR BY ID PT' },
  // Real tables from the user's Db Defs screens (12/11/2026) that sit next to the Tier II tables.
  { code: 'DIS', description: 'Discipline Data', simulated: false, relatedToStu: false, source: 'Official', note: 'Not simulated. A second discipline table (PID, DT, CD, CN Consequence); DSP links to ADS, not DIS, so the lab uses ADS' },
  { code: 'PGM', description: 'Special Program Details', simulated: false, relatedToStu: false, source: 'Official', note: 'Not simulated. One row per program record, with program code and dates; PGMS has the status' },
  { code: 'LAS', description: 'Language Assess Scores', simulated: false, relatedToStu: false, source: 'Official', note: 'Not simulated. Language test scores; it follows LAC' },
];

/**
 * The links the lab simulates, from a table to the tables it relates to. Every link is in the Related Tables of the
 * user's Db Defs prints (12/11/2026): STU to SEC, GRD and ATT (SC, SN), TCH (SC, CU) and AHS, IDN, CSE, FOF, CON, TST,
 * FLG (Student ID); SEC to MST (SC, SE) and CRS (CN); MST to CRS (CN) and TCH (SC, TN); GRD to CRS (CN), TCH (SC, TN)
 * and MST (SC, SE); IDN to CSE, AHS, FOF, CON, TST and FLG (Student ID); FOF to FAP (ID, SQ). From the Db Defs screens of
 * 12/11/2026: STU and IDN to ADS, LAC and PGMS (Student ID), and ADS to DSP (PID, SQ). CRS and TCH reach MST
 * only when the path starts with them (LIST CRS MST TCH, and a teacher's sections).
 * Each link is used in the direction that keeps a row to one student. MST to GRD, TCH to ATT and TCH to CSE are in Db
 * Defs too but are left out: joined by section or teacher they would bring in other students' records.
 */
export const RELATED: Record<TableCode, TableCode[]> = {
  STU: ['ATT', 'GRD', 'SEC', 'TCH', 'AHS', 'IDN', 'CSE', 'FOF', 'CON', 'TST', 'FLG', 'ADS', 'LAC', 'PGMS'],
  ATT: [],
  GRD: ['CRS', 'TCH', 'MST'],
  SEC: ['MST', 'CRS'],
  MST: ['CRS', 'TCH'],
  CRS: [],
  TCH: [],
  AHS: [],
  IDN: ['CSE', 'AHS', 'FOF', 'CON', 'TST', 'FLG', 'ADS', 'LAC', 'PGMS'],
  CSE: [],
  FOF: ['FAP'],
  FAP: [],
  CON: [],
  TST: [],
  FLG: [],
  ADS: ['DSP'],
  DSP: [],
  LAC: [],
  PGMS: [],
};

/** The tables the table at position i of a path links to. A path that starts at CRS or TCH continues to MST. */
function linksFrom(path: TableCode[], i: number): TableCode[] {
  if (i === 0 && (path[0] === 'CRS' || path[0] === 'TCH')) return ['MST'];
  return RELATED[path[i]];
}

/**
 * The position of the earlier table that path[i] links to: the nearest one before it that it relates to, or -1 when
 * none does (a broken chain). A table may relate to ANY earlier table, not only the one right before it: Aeries example
 * queries use STU TCH AHS (AHS relates to STU, not TCH) and STU SEC MST CRS TCH (TCH relates to MST, not CRS), and the
 * Aeries Table Relations article's broken chain, STU MST SEC, fails because MST relates to no table before it. Joining
 * to the NEAREST related table (so STU SEC MST TCH finds the class teacher through MST, not the student's teacher
 * through STU.CU) is Simulator-assumed.
 */
export function linkIndex(path: TableCode[], i: number): number {
  for (let j = i - 1; j >= 0; j--) if (linksFrom(path, j).includes(path[i])) return j;
  return -1;
}

/**
 * The tables that can be added to a path: every table that relates to some table already in it, and is not in it yet.
 * (The Aeries Tables list shows only the tables related to the last table chosen; the lab lists every table that can be
 * added, because it simulates only some of the tables Aeries would list.)
 */
export function relatedAfter(path: TableCode[]): TableCode[] {
  const out: TableCode[] = [];
  for (let j = path.length - 1; j >= 0; j--) for (const t of linksFrom(path, j)) if (!path.includes(t) && !out.includes(t)) out.push(t);
  return out;
}

export const SIMULATED_TABLES = TABLES.filter((t) => t.simulated).map((t) => t.code);

/**
 * Real Aeries fields that the lab does not have, with their Aeries name ('' when none is known): fields the Beginning
 * Query examples use, and fields of the Tier II tables from the user's Db Defs screens. Naming one says "not simulated"
 * instead of "not a field code", so an Aeries example never looks like a typo. ADS has its own disposition fields (DS, DY,
 * DD, ED, ST); the lab keeps dispositions in DSP until the user's count shows which table their school fills.
 */
export const NOT_SIMULATED_FIELDS: Partial<Record<TableCode, Record<string, string>>> = {
  STU: { RC1: 'Race1', ETH: 'EthCd', NS: 'next school', NG: 'next grade', NT: 'next teacher' },
  TCH: { TT: 'Title' },
  CRS: { NA: 'NonAcademic/Honors', S1: 'Subject area 1', DE: 'Long Description', LO: 'Low grade', HI: 'High grade', E1: 'CSU Req' },
  ADS: { DS: 'Disposition', DY: 'Days', DD: 'Disposition date', ED: 'End date', ST: 'SuspTag', DE: 'Short Description', SRF: 'Staff Referrer' },
  LAC: { EAC: 'ELAS Code', EAD: 'ELAS Date', RD1: 'Redes Date', L1: 'First Language' },
  PGMS: { EFD: 'Effective Date', P2: 'Distance Learning', P3: 'Title I Part C Migrant', P5: 'Foster Program', P9: 'SARB' },
};

export const TABLE_BY_CODE: Record<string, TableDef> = Object.fromEntries(TABLES.map((t) => [t.code, t]));

export interface SpecialItem {
  token: string;
  description: string;
  simulated: boolean;
  note: string;
}

/** The Special and Math panels. Descriptions come from the Intermediate Query article. */
export const SPECIAL_ITEMS: SpecialItem[] = [
  { token: 'STU.NM', description: 'Full Name', simulated: true, note: 'Joins LN and FN as "Last, First". Not allowed in TOTAL or after IF.' },
  { token: 'STU.MI', description: 'Middle Initial', simulated: true, note: 'First letter of MN. Same two restrictions as NM (Simulator-assumed).' },
  { token: '.DAY', description: 'Day Value', simulated: true, note: 'Day part of a date field.' },
  { token: '.MONTH', description: 'Month Value', simulated: true, note: 'Month part of a date field.' },
  { token: '.YEAR', description: 'Year Value', simulated: true, note: 'Year part of a date field.' },
  { token: '.YEARS', description: '# Years Ago (Age)', simulated: true, note: 'Completed years from the date to the lab’s fixed "today".' },
  { token: '?', description: 'Description', simulated: true, note: 'Adds the description of a code, like ATT.AL? or CSE.DI?. Works on fields that have a code list (Simulator-assumed set).' },
  { token: '\\', description: 'New Line', simulated: false, note: 'Label and letter layout. Not simulated.' },
  { token: 'BARCODE', description: 'Barcode', simulated: false, note: 'Label barcodes. Not simulated.' },
  { token: '.VALUE', description: 'of an Extended Field', simulated: false, note: 'Extended fields are not simulated.' },
  { token: '.LEVEL', description: 'of an Extended Field', simulated: false, note: 'Extended fields are not simulated.' },
];

export const MATH_ITEMS: SpecialItem[] = [
  { token: '((', description: 'Start Math', simulated: true, note: 'Starts a calculated column in a LIST field list. End it with )).' },
  { token: '))', description: 'Stop Math', simulated: true, note: 'Ends a calculated column.' },
  { token: '+', description: 'Add', simulated: true, note: 'Add, inside (( )).' },
  { token: '-', description: 'Sub', simulated: true, note: 'Subtract, inside (( )).' },
  { token: '*', description: 'Mult', simulated: true, note: 'Multiply, inside (( )).' },
  { token: '/', description: 'Div', simulated: true, note: 'Divide, inside (( )). Whole numbers divide to a whole number; write 1.0 * first for a decimal.' },
];

export const COMMANDS = [
  { token: 'LIST', description: 'Display Output', enabled: true },
  { token: 'TOTAL', description: 'Display Totals', enabled: true },
  { token: 'SKIP', description: 'Bypass Records', enabled: false },
  { token: 'KEEP', description: 'Select Records', enabled: false },
  { token: 'CHANGE', description: 'Change Data', enabled: false },
];

export const COMPARISONS: { token: string; description: string }[] = [
  { token: '=', description: 'Equals' },
  { token: '#', description: 'Not Equal' },
  { token: '>', description: 'Greater Than' },
  { token: '>=', description: 'Greater or Equal' },
  { token: '<', description: 'Less Than' },
  { token: '<=', description: 'Less or Equal' },
  { token: ':', description: 'Contains' },
  { token: ';', description: 'Not Contains' },
];

export const DEFAULT_LIST_FIELDS: string[] = LIST_STU_FIELDS.map((f) => f.code);

export function sourceLabel(tag: SourceTag): string {
  switch (tag) {
    case 'Official':
      return 'Official';
    case 'Aeries-hosted':
      return 'Aeries-hosted, community-sourced';
    case 'Secondary':
      return 'Secondary';
    case 'Assumed':
      return 'Simulator-assumed';
  }
}

/**
 * A date part (BD.MONTH) used after BY or IF, or in TOTAL, behaves like a number field.
 * A date that was never entered gives 0. Completed years are counted to the lab's fixed today.
 */
export function dateFnField(f: FieldDef, fn: 'DAY' | 'MONTH' | 'YEAR' | 'YEARS', today: string): FieldDef {
  return {
    ...f,
    code: `${f.code}.${fn}`,
    description: `${f.description} (${fn.toLowerCase()})`,
    type: 'number',
    example: '12',
    typeNote: `Number taken from the date ${f.code}`,
    describe: undefined,
    get: (r: Row) => {
      const iso = String(f.get(r) ?? '');
      const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
      if (!m) return 0;
      const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
      if (fn === 'DAY') return d;
      if (fn === 'MONTH') return mo;
      if (fn === 'YEAR') return y;
      const [ty, tm, td] = today.split('-').map(Number);
      let yrs = ty - y;
      if (tm < mo || (tm === mo && td < d)) yrs -= 1;
      return yrs;
    },
  };
}
