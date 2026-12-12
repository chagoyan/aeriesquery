export interface Question {
  text: string;
  options: string[];
  answer: number;
  explain: string;
}

export interface Step {
  task: string;
  hint: string;
  /** The example solution. It is also the reference query the checker compares against. */
  solution: string;
  /** Pre-loads a broken query for the "fix it" exercise. */
  starter?: string;
  /** Column codes the result must contain, in the order they are compared. */
  required: string[];
  /** True when the order of the records matters for this step. */
  ordered: boolean;
  /** True when the step needs the Include Inactive Students box ticked. */
  includeInactive?: boolean;
  /** A step answered by its question alone, with no query to check (the analysis-panel step). */
  noQuery?: boolean;
  question?: Question;
  afterPass?: string;
}

export interface Exercise {
  id: number;
  title: string;
  intro: string;
  /** A worked example, different from the exercise answers, that the learner can load and run. */
  example?: { query: string; note: string };
  steps: Step[];
  optional?: boolean;
  /** An exercise that must be finished before this one opens. */
  unlockAfter?: number;
  /** Placeholder for exercises that arrive in a later phase. */
  later?: { phase: number; note: string };
}

const ALL_STU = ['SC', 'SN', 'LN', 'FN', 'MN', 'ID', 'SX', 'GN', 'GR', 'BD', 'PG', 'CU', 'TG', 'LF', 'SEM', 'CNS'];

export const EXERCISES: Exercise[] = [
  {
    id: 1,
    title: 'Meet LIST STU',
    intro: 'LIST displays records. STU is the Student Data table. A query is a command, a table, then optional fields, a sort, and a condition.',
    example: { query: 'LIST STU ID LN FN GR', note: 'Command, table, then the fields you want to see.' },
    steps: [
      {
        task: 'Run LIST STU with no fields, then look at the order of the rows.',
        hint: 'Click LIST, then STU in the Tables panel, then Run. You do not need to pick any fields.',
        solution: 'LIST STU',
        required: ALL_STU,
        ordered: true,
        question: {
          text: 'When you do not add BY, how does Aeries sort a student list?',
          options: ['By student number', 'By last name, then first name', 'By grade, then last name', 'By birthdate'],
          answer: 1,
          explain: 'Without BY, Aeries sorts by last name, then first name. You can see it in the Last Name and First Name columns.',
        },
      },
    ],
  },
  {
    id: 2,
    title: 'Pick columns and sort them',
    intro: 'Fields come right after the table, in the order you want the columns. BY sorts the results, and you can list several sort fields.',
    example: { query: 'LIST STU GR LN FN BY GR LN', note: 'Grade first, then names, sorted by grade and then last name.' },
    steps: [
      {
        task: 'Show ID, LN, FN and GR, sorted by GR, then by first name (FN), then LN.',
        hint: 'After STU, click ID, LN, FN and GR. Then click BY, and click GR, FN and LN in that order.',
        solution: 'LIST STU ID LN FN GR BY GR FN LN',
        required: ['ID', 'LN', 'FN', 'GR'],
        ordered: true,
        afterPass: 'The BY fields can be different from the fields you display, and the order of the BY fields matters: BY GR LN would list each grade in last-name order instead.',
      },
    ],
  },
  {
    id: 3,
    title: 'Simple conditions with IF',
    intro: 'IF limits the records. A condition is a field, a comparison symbol and a value. Join conditions with AND or OR.',
    example: { query: 'LIST STU LN GR IF GR = 9 OR GR = 12', note: 'Freshmen and seniors. Every entry has a space around it.' },
    steps: [
      {
        task: 'Show ID, LN, FN and GR for seniors only (grade 12).',
        hint: 'Add IF at the end, then GR, then the = symbol, then type 12.',
        solution: 'LIST STU ID LN FN GR IF GR = 12',
        required: ['ID', 'LN', 'FN', 'GR'],
        ordered: false,
      },
      {
        task: 'Revise it to show tenth graders or seniors.',
        hint: 'Use OR between two complete comparisons: each side needs its own field, symbol and value.',
        solution: 'LIST STU ID LN FN GR IF GR = 10 OR GR = 12',
        required: ['ID', 'LN', 'FN', 'GR'],
        ordered: false,
        afterPass: 'In this lab AND is applied before OR, and parentheses override. The Aeries articles do not state that rule, so it is a simulator choice.',
      },
    ],
  },
  {
    id: 4,
    title: 'Contains, and comparing two fields',
    intro: 'The colon : means contains and the semicolon ; means does not contain. A field code on the right of the symbol is compared row by row.',
    example: { query: 'LIST STU LN FN IF LN : SON', note: 'Last names that contain SON.' },
    steps: [
      {
        task: 'Show ID, LN and FN for students whose last name contains SON.',
        hint: 'The colon : means contains. Text values are not case sensitive in this lab.',
        solution: 'LIST STU ID LN FN IF LN : SON',
        required: ['ID', 'LN', 'FN'],
        ordered: false,
      },
      {
        task: "Show ID, LN, FN and PG for students whose guardian name does NOT contain the student's last name.",
        hint: 'The semicolon ; means does not contain. Put the field code LN on the right of the symbol.',
        solution: 'LIST STU ID LN FN PG IF PG ; LN',
        required: ['ID', 'LN', 'FN', 'PG'],
        ordered: false,
        afterPass: 'A bare word that is a field code is read as a field. To compare with the text itself, put it in quotes.',
      },
    ],
  },
  {
    id: 5,
    title: 'Zero, blank, and inactive students',
    intro: 'A teacher number (CU, Tchr Num) of 0 means none. By default only active students appear; the Include Inactive Students box adds the rest.',
    example: { query: 'LIST STU LN FN CU IF CU = 0', note: 'Students with no teacher number.' },
    steps: [
      {
        task: 'Find active students with no teacher number (CU = 0). Show ID, LN, FN and CU.',
        hint: 'CU = 0, and that is a zero, not the letter O.',
        solution: 'LIST STU ID LN FN CU IF CU = 0',
        required: ['ID', 'LN', 'FN', 'CU'],
        ordered: false,
      },
      {
        task: 'Run the same query with Include Inactive Students ticked, and compare the number of records.',
        hint: 'Tick the Include Inactive Students box above the buttons, then run the query again.',
        solution: 'LIST STU ID LN FN CU IF CU = 0',
        required: ['ID', 'LN', 'FN', 'CU'],
        ordered: false,
        includeInactive: true,
        afterPass: 'Add the TG column to see which students are inactive. In this lab a blank TG is active and I is inactive.',
      },
    ],
  },
  {
    id: 6,
    title: 'Counting with TOTAL',
    intro: 'TOTAL counts records. Every field in a TOTAL query must also appear after BY. Aeries examples always list them in the same order, and this lab requires that.',
    example: { query: 'TOTAL STU SX BY SX', note: 'One count per sex code. SX is in both the field list and BY.' },
    steps: [
      {
        task: 'Count students by grade.',
        hint: 'TOTAL STU GR, then BY GR.',
        solution: 'TOTAL STU GR BY GR',
        required: ['GR', 'Total Rcds'],
        ordered: true,
      },
      {
        task: 'Count students by teacher number (CU) and grade.',
        hint: 'Put both fields after STU, and both after BY, in the same order.',
        solution: 'TOTAL STU CU GR BY CU GR',
        required: ['CU', 'GR', 'Total Rcds'],
        ordered: true,
        afterPass: 'TOTAL STU with no fields and no BY gives one overall count.',
      },
    ],
  },
  {
    id: 7,
    title: 'Fix the broken queries',
    intro: 'Aeries tells you when a query does not work. Read the message, fix the query, and run it again.',
    example: { query: 'LIST STU LN FN IF GR = 11', note: 'A working query: command, table, fields, IF, spaces everywhere.' },
    steps: [
      {
        task: 'This query reports "Invalid table code". Fix it so it lists ID, LN and FN.',
        hint: 'Compare the table code with the Tables panel.',
        starter: 'LIST STUU ID LN FN',
        solution: 'LIST STU ID LN FN',
        required: ['ID', 'LN', 'FN'],
        ordered: true,
      },
      {
        task: 'One field code is misspelled. Fix it so the query lists ID, LN and FN.',
        hint: 'Check the codes against the Fields panel. The message suggests a close match.',
        starter: 'LIST STU ID LN FM',
        solution: 'LIST STU ID LN FN',
        required: ['ID', 'LN', 'FN'],
        ordered: true,
      },
      {
        task: 'The condition is incomplete. Complete it so the list shows only seniors.',
        hint: 'A condition needs a field, a symbol and a value.',
        starter: 'LIST STU ID LN FN IF GR =',
        solution: 'LIST STU ID LN FN IF GR = 12',
        required: ['ID', 'LN', 'FN'],
        ordered: false,
      },
    ],
  },
  {
    id: 8,
    title: 'Grades: an F in 1st Prg',
    intro:
      'A two-table query starts with STU and adds a related table: LIST STU GRD. Every field is then written with its table in front, like STU.LN or GRD.M1. Each result row is one grade record, which is one class for one student. GRD has one mark field per grading period: M1 is 1st Prg (the first progress report), M2 is 1st Qtr, M3 is 2nd Prg, and so on up to M10, 2nd Sem.',
    unlockAfter: 7,
    example: { query: 'LIST STU GRD STU.LN GRD.PD GRD.M2 IF GRD.M2 = D', note: 'Two tables, so every field starts with its table code.' },
    steps: [
      {
        task: 'List the students with an F in 1st Prg (GRD.M1). Show ID, LN, FN, GR, PD, CN and M1, each with its table in front.',
        hint: 'LIST STU GRD, then STU.ID STU.LN STU.FN STU.GR GRD.PD GRD.CN GRD.M1, then IF GRD.M1 = F.',
        solution: 'LIST STU GRD STU.ID STU.LN STU.FN STU.GR GRD.PD GRD.CN GRD.M1 IF GRD.M1 = F',
        required: ['STU.ID', 'STU.LN', 'STU.FN', 'STU.GR', 'GRD.PD', 'GRD.CN', 'GRD.M1'],
        ordered: false,
        question: {
          text: 'One student has an F in two different classes. How does the result show that student?',
          options: ['Twice, one row for each F record', 'Once, with both Fs in one row', 'Not at all, because Aeries hides repeats'],
          answer: 0,
          explain:
            'One row is one grade record, so a student with two Fs appears twice. The results window shows both numbers: records (rows) and students (distinct people). Counting rows is not counting students.',
        },
      },
      {
        task: 'List the records whose 1st Prg mark (GRD.M1) contains an A. Show LN, PD, CN and M1, each with its table in front.',
        hint: 'The : symbol means contains, so GRD.M1 : A matches A and A-. The = symbol matches only an exact A.',
        solution: 'LIST STU GRD STU.LN GRD.PD GRD.CN GRD.M1 IF GRD.M1 : A',
        required: ['STU.LN', 'GRD.PD', 'GRD.CN', 'GRD.M1'],
        ordered: false,
        afterPass: 'Look for A- in the M1 column. GRD.M1 = A would have left those records out.',
      },
      {
        task: 'Fix the broken query so it lists the records with an F in 1st Prg: STU.LN and GRD.M1.',
        hint: 'Two things are wrong: the related table must come after STU, and the fields need their table in front.',
        starter: 'LIST GRD STU LN M1 IF M1 = F',
        solution: 'LIST STU GRD STU.LN GRD.M1 IF GRD.M1 = F',
        required: ['STU.LN', 'GRD.M1'],
        ordered: false,
      },
    ],
  },
  {
    id: 9,
    title: 'Attendance on one date',
    intro:
      'LIST STU ATT joins each student to attendance records. One row is one attendance record: one student, one date, one all-day code (ATT.AL). Dates are written MM/DD/YYYY and compared as dates.',
    unlockAfter: 8,
    example: { query: 'LIST STU ATT STU.LN ATT.DT ATT.AL IF ATT.AL = T', note: 'All tardy records. Add a date condition for one day.' },
    steps: [
      {
        task: 'Find the records with all-day code U (Unexcused) on 11/16/2026. Show ID, LN, FN, DT and AL, each with its table in front.',
        hint: 'Both conditions must be true, so join them with AND: ATT.DT = 11/16/2026 AND ATT.AL = U.',
        solution: 'LIST STU ATT STU.ID STU.LN STU.FN ATT.DT ATT.AL IF ATT.DT = 11/16/2026 AND ATT.AL = U',
        required: ['STU.ID', 'STU.LN', 'STU.FN', 'ATT.DT', 'ATT.AL'],
        ordered: false,
        afterPass: 'The results window lists what each code means under the grid.',
      },
      {
        task: 'Count the U records from 11/09/2026 through 11/20/2026 for each student. Show ID and LN with the count.',
        hint: 'TOTAL STU ATT STU.ID STU.LN BY STU.ID STU.LN IF ... Use >= and <= for the two dates.',
        solution: 'TOTAL STU ATT STU.ID STU.LN BY STU.ID STU.LN IF ATT.AL = U AND ATT.DT >= 11/09/2026 AND ATT.DT <= 11/20/2026',
        required: ['STU.ID', 'STU.LN', 'Total Rcds'],
        ordered: false,
        question: {
          text: 'Why is this count not the same as a student\u2019s attendance percentage?',
          options: [
            'A percentage needs days present and days enrolled, and this counts only records with one code',
            'Aeries cannot count attendance records',
            'Because the count only includes active students',
          ],
          answer: 0,
          explain:
            'Counting U records says how many unexcused days a student has. A percentage needs days present (the numerator) and days enrolled (the denominator), which come from attendance history (the AHS table).',
        },
      },
    ],
  },
  {
    id: 10,
    title: 'Dates and ages',
    optional: true,
    unlockAfter: 7,
    intro: 'Date functions split a date field. .DAY, .MONTH and .YEAR show that part of the date, and .YEARS counts years from the date to today. They go in the field list, and also after IF, after BY and in TOTAL.',
    example: { query: 'LIST STU LN BD BD.YEAR IF GR = 10', note: 'Birth year for sophomores.' },
    steps: [
      {
        task: 'For seniors, show ID, LN, FN, BD, BD.MONTH, BD.YEAR and BD.YEARS.',
        hint: 'Add BD to the field list, then click the .MONTH, .YEAR and .YEARS buttons in the Special panel. Each one adds a new field built from BD.',
        solution: 'LIST STU ID LN FN BD BD.MONTH BD.YEAR BD.YEARS IF GR = 12',
        required: ['ID', 'LN', 'FN', 'BD', 'BD.MONTH', 'BD.YEAR', 'BD.YEARS'],
        ordered: false,
        question: {
          text: 'Why does this lab always count age as of 12/05/2026?',
          options: [
            'So results are identical on every reload and can be checked',
            'Because Aeries always uses that date',
            'Because the students are all born that day',
          ],
          answer: 0,
          explain: 'Real Aeries uses the current date. The lab fixes "today" so a correct answer never changes from one day to the next.',
        },
      },
      {
        task: 'List the students with a December birthday. Show ID, LN, FN and BD, and use a date function in the IF.',
        hint: 'The Aeries manual gives IF STU.BD.MONTH = 12. With one table you can write IF BD.MONTH = 12.',
        solution: 'LIST STU ID LN FN BD IF BD.MONTH = 12',
        required: ['ID', 'LN', 'FN', 'BD'],
        ordered: false,
      },
    ],
  },
  {
    id: 11,
    title: '90% attendance and two or more Fs',
    intro:
      'A simulator exercise that combines two things Aeries keeps apart: grade marks and attendance. Step 1 is a real two-table query. Then you open a separate analysis panel in this lab, which counts each student\u2019s F records and sets them beside seeded attendance figures. A student is flagged when attendance is at least 90% and there are two or more Fs.',
    unlockAfter: 9,
    steps: [
      {
        task: 'Run a GRD query for the F marks in 1st Prg (GRD.M1). Show ID, LN, FN, PD, CN and M1, each with its table in front.',
        hint: 'You wrote this in exercise 8: LIST STU GRD ... IF GRD.M1 = F. Each row is one class record, which is what the panel counts.',
        solution: 'LIST STU GRD STU.ID STU.LN STU.FN GRD.PD GRD.CN GRD.M1 IF GRD.M1 = F',
        required: ['STU.ID', 'STU.LN', 'STU.FN', 'GRD.PD', 'GRD.CN', 'GRD.M1'],
        ordered: false,
        question: {
          text: 'One student has 162 days present out of 180 enrolled and two Fs. Another has 161 of 180 and two Fs. Which students does the rule flag?',
          options: ['Only the first student', 'Only the second student', 'Both', 'Neither'],
          answer: 0,
          explain:
            '162 of 180 is exactly 90.0%, which meets \u201cat least 90%\u201d. 161 of 180 is 89.4%, which does not. The panel compares the unrounded ratio, so a value that merely rounds up to 90.0 is not flagged.',
        },
        afterPass: 'Now open the analysis panel with the button below.',
      },
      {
        task: 'Open the analysis panel, then answer a question about what it shows.',
        hint: 'Look at the row for a student with 0 days enrolled.',
        solution: '',
        required: [],
        ordered: false,
        noQuery: true,
        question: {
          text: 'In the panel, what happens for a student with 0 days enrolled and two Fs?',
          options: [
            'Attendance shows n/a (0 days enrolled) and the student is never flagged',
            'Attendance shows 0% and the student is flagged',
            'The panel divides by zero and shows an error',
          ],
          answer: 0,
          explain: 'A percentage needs days enrolled. With none, the panel shows n/a, never divides by zero, and never flags the student on attendance.',
        },
      },
    ],
  },
  {
    id: 12,
    title: 'Classes, courses and teachers',
    optional: true,
    unlockAfter: 8,
    intro:
      'SEC lists the classes a student is in. MST describes each class: period, course, teacher and term. CRS has the course title and TCH the teacher. Each table must relate to a table before it, so the path runs STU SEC MST CRS TCH: SEC relates to STU, MST to SEC, CRS to MST, and TCH to MST. One row is one class for one student, and every field is written with its table.',
    example: { query: 'LIST STU SEC MST STU.LN MST.PD MST.RM IF MST.PD = 5', note: 'Students and the rooms of their period 5 classes.' },
    steps: [
      {
        task: 'List the classes in period 2. Show STU.LN, STU.FN, MST.PD and MST.CN for each class.',
        hint: 'The path is STU SEC MST. Then the four fields, each with its table, and IF MST.PD = 2.',
        solution: 'LIST STU SEC MST STU.LN STU.FN MST.PD MST.CN IF MST.PD = 2',
        required: ['STU.LN', 'STU.FN', 'MST.PD', 'MST.CN'],
        ordered: false,
        afterPass: 'SEC and MST link by the section number, MST.SE. A section number is unique within a school.',
      },
      {
        task: 'For the same period 2 classes, show the student, the period, the course title and the teacher name: STU.LN, MST.PD, CRS.CO and TCH.TE.',
        hint: 'Extend the path: STU SEC MST CRS TCH. CRS links through the course number and TCH through the teacher number.',
        solution: 'LIST STU SEC MST CRS TCH STU.LN MST.PD CRS.CO TCH.TE IF MST.PD = 2',
        required: ['STU.LN', 'MST.PD', 'CRS.CO', 'TCH.TE'],
        ordered: false,
      },
      {
        task: 'For each teacher, count the student enrollments in classes that are not year-long (MST.SM # Y): one record per student in each class. Show TCH.TE with the count.',
        hint: 'TOTAL STU SEC MST TCH TCH.TE BY TCH.TE IF ... The term values are Y for a year-long class, F for fall and S for spring.',
        solution: 'TOTAL STU SEC MST TCH TCH.TE BY TCH.TE IF MST.SM # Y',
        required: ['TCH.TE', 'Total Rcds'],
        ordered: false,
      },
      {
        task: 'Fix the broken query so it lists the period 2 classes with STU.LN and MST.PD. It returns no data as written.',
        hint: 'Each table must relate to a table before it. MST relates to SEC, not to STU, so SEC has to come first.',
        starter: 'LIST STU MST SEC STU.LN MST.PD IF MST.PD = 2',
        solution: 'LIST STU SEC MST STU.LN MST.PD IF MST.PD = 2',
        required: ['STU.LN', 'MST.PD'],
        ordered: false,
        question: {
          text: 'Why does STU MST SEC return "Your query does not return any data!" instead of an error?',
          options: [
            'MST does not relate to STU, so no records link up; Aeries runs the query and finds nothing',
            'The master schedule table is empty',
            'The table codes are spelled wrong',
          ],
          answer: 0,
          explain: 'Each table must relate to a table before it in the path. Only STU comes before MST, and MST does not relate to STU, so MST links to nothing: the query runs and returns no data. The fix is the order: STU SEC MST.',
        },
      },
    ],
  },
  {
    id: 13,
    title: 'Teachers, and starting anywhere',
    optional: true,
    unlockAfter: 8,
    intro:
      'STU relates straight to TCH: a student\'s teacher number (STU.CU) finds the teacher. In Aeries a path does not have to start at STU, so you can also start at MST, CRS or TCH. A student whose STU.CU is 0 has no teacher and drops out of an STU TCH list.',
    example: { query: 'LIST STU TCH STU.NM TCH.TE TCH.RM IF STU.GR = 9', note: 'Grade 9 students with their teacher and room.' },
    steps: [
      {
        task: 'List every student with their teacher, sorted by teacher: STU.NM and TCH.TE.',
        hint: 'LIST STU TCH, then the two fields with their tables, then BY TCH.TE.',
        solution: 'LIST STU TCH STU.NM TCH.TE BY TCH.TE',
        required: ['STU.NM', 'TCH.TE'],
        ordered: true,
      },
      {
        task: 'Count the students each teacher has. Show TCH.TE with the count.',
        hint: 'TOTAL STU TCH TCH.TE BY TCH.TE.',
        solution: 'TOTAL STU TCH TCH.TE BY TCH.TE',
        required: ['TCH.TE', 'Total Rcds'],
        ordered: false,
      },
      {
        task: 'Start at MST. List the period 2 sections with MST.SE, MST.PD, CRS.CO and TCH.TE, sorted by teacher.',
        hint: 'The path is MST CRS TCH. There are no students in it, so there are no STU fields.',
        solution: 'LIST MST CRS TCH MST.SE MST.PD CRS.CO TCH.TE BY TCH.TE IF MST.PD = 2',
        required: ['MST.SE', 'MST.PD', 'CRS.CO', 'TCH.TE'],
        ordered: true,
        afterPass: 'One row is one section here, not one class for one student. Starting at MST, CRS or TCH is how Aeries admins list schedules.',
      },
      {
        task: 'Answer a question about students with no teacher.',
        hint: 'Look at STU.CU in a plain LIST STU.',
        solution: '',
        required: [],
        ordered: false,
        noQuery: true,
        question: {
          text: 'Why does a student with STU.CU = 0 not appear in LIST STU TCH?',
          options: [
            'There is no teacher record to link to, so the student has no row',
            'Aeries hides students with a 0 in any field',
            'STU TCH only lists inactive students',
          ],
          answer: 0,
          explain: 'A related table joins each student to a matching record. With no teacher number there is no match, so that student has no row. A plain LIST STU still shows them.',
        },
      },
    ],
  },
  {
    id: 14,
    title: 'Attendance percentages',
    optional: true,
    unlockAfter: 8,
    intro:
      'AHS holds a student\'s yearly attendance totals: days enrolled (EN), present (PR), absent (AB), unexcused (AU) and tardies (TD). A calculation goes between (( and )) in the field list. Whole numbers divide to a whole number, so write 1.0 * first when you want decimals. Put a space after (( and before )); inside, + - * / work with or without spaces, so AHS.PR/AHS.EN is fine.',
    example: { query: 'LIST STU AHS STU.NM AHS.EN AHS.AB (( AHS.EN - AHS.AB ))', note: 'Days enrolled minus days absent.' },
    steps: [
      {
        task: 'Show STU.NM, AHS.PR, AHS.EN and the whole-number percent present: (( 100 * AHS.PR / AHS.EN )). Some students have 0 days enrolled, so leave them out with IF AHS.EN # 0.',
        hint: 'LIST STU AHS, the three fields, then (( 100 * AHS.PR / AHS.EN )), then IF AHS.EN # 0.',
        solution: 'LIST STU AHS STU.NM AHS.PR AHS.EN (( 100 * AHS.PR / AHS.EN )) IF AHS.EN # 0',
        required: ['STU.NM', 'AHS.PR', 'AHS.EN', '(( 100 * AHS.PR / AHS.EN ))'],
        ordered: false,
        afterPass: 'Look at the percent column: it has no decimals. 100 * 70 / 76 is divided as whole numbers, so the fraction is cut off.',
      },
      {
        task: 'Now the same list with decimals: (( 1.0 * AHS.PR / AHS.EN * 100 )). Keep IF AHS.EN # 0.',
        hint: 'Starting the calculation with 1.0 makes every step a decimal.',
        solution: 'LIST STU AHS STU.NM AHS.PR AHS.EN (( 1.0 * AHS.PR / AHS.EN * 100 )) IF AHS.EN # 0',
        required: ['STU.NM', 'AHS.PR', 'AHS.EN', '(( 1.0 * AHS.PR / AHS.EN * 100 ))'],
        ordered: false,
        question: {
          text: 'Why did the first percent column show no decimals?',
          options: [
            'Two whole numbers divide to a whole number',
            'The percent is rounded to the nearest 10',
            'AHS stores percents as whole numbers',
          ],
          answer: 0,
          explain: 'Aeries does the math like SQL: whole number divided by whole number gives a whole number. A decimal like 1.0 in the calculation turns the result into a decimal.',
        },
      },
      {
        task: 'List the students with more than 1 absence, most absences first: STU.NM and AHS.AB.',
        hint: 'BY AHS.AB ^ sorts largest first. The condition is IF AHS.AB > 1.',
        solution: 'LIST STU AHS STU.NM AHS.AB BY AHS.AB ^ IF AHS.AB > 1',
        required: ['STU.NM', 'AHS.AB'],
        ordered: true,
      },
      {
        task: 'Answer a question about dividing by zero.',
        hint: 'Try (( 100 * AHS.PR / AHS.EN )) with no IF, and read the message.',
        solution: '',
        required: [],
        ordered: false,
        noQuery: true,
        question: {
          text: 'A calculation divides by AHS.EN, and a student has 0 days enrolled. How do real Aeries queries avoid the error?',
          options: ['Add IF AHS.EN # 0 so those rows are left out', 'Sort the list by AHS.EN', 'Write 1.0 in front of the calculation'],
          answer: 0,
          explain: 'The condition runs before the calculation, so students with 0 days enrolled never reach the division. The Aeries attendance-percent queries all include AHS.EN # 0.',
        },
      },
    ],
  },
  {
    id: 15,
    title: 'IEP and 504 students',
    optional: true,
    unlockAfter: 8,
    intro:
      'CSE holds special education records and FOF holds 504 plans. A record that has not ended has a blank end date: FOF.ED (Leave Date) for a 504 plan, CSE.XD (ExitDate) for special education. Test for a blank date with = NULL. Put ? after a code field (CSE.DI?) to show its description instead of the code. CSE links to the student by Student ID, so it can follow STU (STU CSE) or IDN (STU IDN CSE, as in the Aeries examples). All the students and records here are invented.',
    example: { query: 'LIST STU FOF STU.NM FOF.MT? FOF.RD IF FOF.ED = NULL', note: 'Active 504 plans with the Meeting Type and the Next Review Date.' },
    steps: [
      {
        task: 'List the students with an active 504 plan: STU.NM, STU.GR, FOF.SD (Effective Date) and FOF.RD (Next Review Date). A plan is active when it has an Effective Date and no Leave Date (FOF.ED).',
        hint: 'IF FOF.SD # NULL AND FOF.ED = NULL',
        solution: 'LIST STU FOF STU.NM STU.GR FOF.SD FOF.RD IF FOF.SD # NULL AND FOF.ED = NULL',
        required: ['STU.NM', 'STU.GR', 'FOF.SD', 'FOF.RD'],
        ordered: false,
      },
      {
        task: 'List the students with an active IEP: STU.NM, CSE.DI? (the disability description) and CSE.ED (EntryDate). An IEP is active when CSE.DI is above 0 and CSE.XD (ExitDate) is NULL.',
        hint: 'The path is STU IDN CSE (STU CSE also works). Put ? right after CSE.DI with no space.',
        solution: 'LIST STU IDN CSE STU.NM CSE.DI? CSE.ED IF CSE.DI > 0 AND CSE.XD = NULL',
        required: ['STU.NM', 'CSE.DI?', 'CSE.ED'],
        ordered: false,
      },
      {
        task: 'List the accommodations for active 504 plans: STU.NM, FAP.CD? and FAP.AC. Plans with no Leave Date (FOF.ED = NULL) are active.',
        hint: 'The path is STU FOF FAP. One row is one accommodation.',
        solution: 'LIST STU FOF FAP STU.NM FAP.CD? FAP.AC IF FOF.ED = NULL',
        required: ['STU.NM', 'FAP.CD?', 'FAP.AC'],
        ordered: false,
      },
      {
        task: 'Fix the query so it lists active 504 plans for students in grade 11 or 12 only. As written it also lists plans that have ended.',
        hint: 'AND is applied before OR. Put parentheses around the two grade tests.',
        starter: 'LIST STU FOF STU.NM STU.GR FOF.ED IF FOF.ED = NULL AND STU.GR = 11 OR STU.GR = 12',
        solution: 'LIST STU FOF STU.NM STU.GR FOF.ED IF FOF.ED = NULL AND ( STU.GR = 11 OR STU.GR = 12 )',
        required: ['STU.NM', 'STU.GR', 'FOF.ED'],
        ordered: false,
        question: {
          text: 'In FOF.ED = NULL AND STU.GR = 11 OR STU.GR = 12, which students does the OR let in?',
          options: [
            'Every grade 12 student with a plan, even if it ended',
            'Only grade 12 students with active plans',
            'Nobody, because AND and OR cannot be mixed',
          ],
          answer: 0,
          explain: 'AND is applied first: (FOF.ED = NULL AND STU.GR = 11) OR STU.GR = 12. So any grade 12 plan matches. Parentheses make the grade test apply to both.',
        },
      },
    ],
  },
  {
    id: 16,
    title: 'Contacts, ELPAC levels and health flags',
    optional: true,
    unlockAfter: 8,
    intro:
      'Three more tables follow STU. CON holds the parents and guardians (email, phones, primary contact). TST holds test records: the Summative ELPAC has TST.ID = ELPAC, the overall record is TST.PT = 0, and the level 1 to 4 is TST.PL. FLG is the Red Flag Table: FLG.TC names the table a flag is on, and MED is a medical alert. For a Y/N column, list the students who have a record; everyone not listed is N. The practice data has no health details, only that a flag exists. All names, emails and phone numbers are invented.',
    example: { query: 'LIST STU CON STU.NM CON.EM CON.CP IF CON.PC = Y', note: 'The primary contact for every student, with E-Mail and Cell Phone.' },
    steps: [
      {
        task: 'List the primary contact for each student: STU.ID, STU.SEM, CON.EM, CON.CP and CON.TL. A primary contact has CON.PC = Y.',
        hint: 'The path is STU CON. Every field needs its table in front.',
        solution: 'LIST STU CON STU.ID STU.SEM CON.EM CON.CP CON.TL IF CON.PC = Y',
        required: ['STU.ID', 'STU.SEM', 'CON.EM', 'CON.CP', 'CON.TL'],
        ordered: false,
      },
      {
        task: 'Find the contacts with no email: STU.ID, CON.RL? (the relationship description) and CON.EM, where CON.EM is blank.',
        hint: 'Blank text is written " " with a space between the quotes.',
        solution: 'LIST STU CON STU.ID CON.RL? CON.EM IF CON.EM = " "',
        required: ['STU.ID', 'CON.RL?', 'CON.EM'],
        ordered: false,
      },
      {
        task: 'List the overall ELPAC level for each student who has one: STU.ID, TST.PL and TST.TD. Use the overall record only.',
        hint: 'IF TST.ID = ELPAC AND TST.PT = 0. Without TST.PT = 0 you also get the part records.',
        solution: 'LIST STU TST STU.ID TST.PL TST.TD IF TST.ID = ELPAC AND TST.PT = 0',
        required: ['STU.ID', 'TST.PL', 'TST.TD'],
        ordered: false,
        question: {
          text: 'What does leaving out TST.PT = 0 change?',
          options: [
            'Each student also gets rows for the individual ELPAC parts, so one student can appear twice',
            'Nothing, because TST.ID = ELPAC already selects the overall level',
            'The query fails with an error',
          ],
          answer: 0,
          explain: 'ELPAC has an overall record (part 0) and part records (such as part 3). Without the part test a student can appear on several rows with different levels.',
        },
      },
      {
        task: 'Count the students at each ELPAC overall level. Total TST.PL by TST.PL for the overall ELPAC records.',
        hint: 'Every field after the table path must be repeated after BY.',
        solution: 'TOTAL STU TST TST.PL BY TST.PL IF TST.ID = ELPAC AND TST.PT = 0',
        required: ['TST.PL', 'Total Rcds'],
        ordered: false,
      },
      {
        task: 'List the students who have a medical alert flag (FLG.TC = MED): STU.ID and FLG.TC. These are the Y students for a health indicator; everyone else is N.',
        hint: 'The path is STU FLG. With no IF you get every flag, on every table, so add IF FLG.TC = MED.',
        solution: 'LIST STU FLG STU.ID FLG.TC IF FLG.TC = MED',
        required: ['STU.ID', 'FLG.TC'],
        ordered: false,
        question: {
          text: 'The query lists only students who have a flag. How does a spreadsheet get an N for the others?',
          options: [
            'Mark every student on your student list N, then change the listed students to Y',
            'Run the query again with IF FLG.TC = N',
            'Aeries adds an N row for each student automatically',
          ],
          answer: 0,
          explain: 'A LIST only returns records that exist. Join the list to the full student list by student ID and fill Y or N.',
        },
      },
    ],
  },
  {
    id: 17,
    title: 'Tier II: the schedule export',
    optional: true,
    unlockAfter: 8,
    intro:
      'The Tier II schedule export has one row per student per class: Student ID, period, course, teacher name, teacher email and the most recent posted mark. GRD has a mark field for each grading period: M1 1st Prg, M2 1st Qtr, M3 2nd Prg, M4 2nd Qtr, M5 1st Sem, M6 3rd Prg, M7 3rd Qtr, M8 4th Prg, M9 4th Qtr and M10 2nd Sem. On the lab\u2019s today, 2nd Prg (M3) is the latest grading period posted. MST.SM is the term of a class: Y for year-long, F for fall and S for spring. A spring class gets its first mark in 3rd Prg (M6), so until then its marks are blank.',
    example: { query: 'LIST STU GRD MST STU.LN GRD.PD MST.SM GRD.M3 IF STU.GR = 9', note: 'Ninth graders\u2019 classes, with the term and the 2nd Prg mark.' },
    steps: [
      {
        task: 'List every class with STU.ID, GRD.PD, CRS.CO, TCH.TE, TCH.EM, MST.SM and the 2nd Prg mark, GRD.M3.',
        hint: 'The path is STU GRD MST CRS TCH: MST follows GRD (the class\u2019s section), and CRS and TCH follow MST.',
        solution: 'LIST STU GRD MST CRS TCH STU.ID GRD.PD CRS.CO TCH.TE TCH.EM MST.SM GRD.M3',
        required: ['STU.ID', 'GRD.PD', 'CRS.CO', 'TCH.TE', 'TCH.EM', 'MST.SM', 'GRD.M3'],
        ordered: false,
        question: {
          text: 'Some rows have MST.SM = S and a blank M3. Why?',
          options: ['They are spring classes, whose first mark is 3rd Prg (M6)', 'The teacher has not posted the mark yet', 'A blank mark means the student is failing'],
          answer: 0,
          explain: 'Every class uses the same mark fields. A spring class starts after 1st Sem, so its first mark is 3rd Prg, in M6, and M1 to M5 stay blank.',
        },
      },
      {
        task: 'Keep only this semester\u2019s classes. It is fall, so leave out the spring classes with IF MST.SM # S.',
        hint: 'Add IF MST.SM # S to the end of the query from the first step.',
        solution: 'LIST STU GRD MST CRS TCH STU.ID GRD.PD CRS.CO TCH.TE TCH.EM MST.SM GRD.M3 IF MST.SM # S',
        required: ['STU.ID', 'GRD.PD', 'CRS.CO', 'TCH.TE', 'TCH.EM', 'MST.SM', 'GRD.M3'],
        ordered: false,
        afterPass: 'In the spring semester the current classes are Y and S, so the condition becomes IF MST.SM # F. A saved export can leave the condition out and keep MST.SM, so the combiner picks the current classes.',
      },
      {
        task: 'Build the export you would save: the same columns, with every mark field from GRD.M1 to GRD.M10 in place of GRD.M3, and no IF.',
        hint: 'List GRD.M1 GRD.M2 ... GRD.M10 after MST.SM. The M4 to M10 columns are blank for now: those grading periods have not posted.',
        solution: 'LIST STU GRD MST CRS TCH STU.ID GRD.PD CRS.CO TCH.TE TCH.EM MST.SM GRD.M1 GRD.M2 GRD.M3 GRD.M4 GRD.M5 GRD.M6 GRD.M7 GRD.M8 GRD.M9 GRD.M10',
        required: ['STU.ID', 'GRD.PD', 'CRS.CO', 'TCH.TE', 'TCH.EM', 'MST.SM', 'GRD.M1', 'GRD.M2', 'GRD.M3', 'GRD.M4', 'GRD.M5', 'GRD.M6', 'GRD.M7', 'GRD.M8', 'GRD.M9', 'GRD.M10'],
        ordered: false,
        question: {
          text: 'Why does the saved export list every mark field instead of only the latest one?',
          options: [
            'So the same saved query works all year: the combiner reads the latest grading period that has posted',
            'Because Aeries cannot list a single mark field',
            'Because M3 is blank for every class',
          ],
          answer: 0,
          explain: 'The latest posted grading period changes during the year: 2nd Prg now, then 2nd Qtr and 1st Sem. With every mark field in the export, nobody has to edit the saved query; the combiner picks the right field.',
        },
      },
    ],
  },
  {
    id: 18,
    title: 'Tier II: counts for each student',
    optional: true,
    unlockAfter: 8,
    intro:
      'The Tier II student export needs counts: Fs, discipline incidents, suspension events, full-day absences and tardies. TOTAL with BY STU.ID gives one count per student. A student with nothing to count has no row in a TOTAL result. ADS holds discipline incidents from every year and every school, so count only this school year (ADS.DT >= 08/13/2026, the first day) at CHS (ADS.SCL = 80). DSP holds the dispositions of each incident, one row each. The disposition codes are CHS\u2019s own, and SUS is a suspension; CHS leaves SuspTag (DSP.ST) blank. The offense codes and every incident here are invented.',
    example: { query: 'LIST STU ADS STU.ID ADS.DT ADS.CD? ADS.SCL', note: 'Every incident, from every year and school, with what the code means.' },
    steps: [
      {
        task: 'Count the failing 2nd Prg marks (GRD.M3) for each student. An F- is failing too. Show STU.ID with the count.',
        hint: 'TOTAL STU GRD STU.ID BY STU.ID IF ... The : symbol means contains, and F and F- are the only marks that contain F.',
        solution: 'TOTAL STU GRD STU.ID BY STU.ID IF GRD.M3 : F',
        required: ['STU.ID', 'Total Rcds'],
        ordered: false,
        afterPass: 'GRD.M3 = F would miss the F- marks. GRD.M3 = F OR GRD.M3 = F- works too. The combiner can also count Fs from the schedule export, since it has every mark.',
      },
      {
        task: 'Count each student\u2019s discipline incidents this school year at CHS. Show STU.ID with the count.',
        hint: 'TOTAL STU ADS STU.ID BY STU.ID IF ADS.DT >= 08/13/2026 AND ADS.SCL = 80',
        solution: 'TOTAL STU ADS STU.ID BY STU.ID IF ADS.DT >= 08/13/2026 AND ADS.SCL = 80',
        required: ['STU.ID', 'Total Rcds'],
        ordered: false,
        question: {
          text: 'A student had no incidents this year. What does the TOTAL result show for them?',
          options: ['Nothing: the student has no row, so the combiner fills in 0', 'A row with a count of 0', 'A row with a blank count'],
          answer: 0,
          explain: 'TOTAL counts records that exist. A student with no ADS records this year has no row, so the combiner treats a missing student as 0.',
        },
      },
      {
        task: 'Count each student\u2019s suspension dispositions this school year at CHS: the dispositions whose code (DSP.DS) is SUS. Show STU.ID with the count.',
        hint: 'Add DSP after ADS, keep both ADS conditions, and add AND DSP.DS = SUS.',
        solution: 'TOTAL STU ADS DSP STU.ID BY STU.ID IF ADS.DT >= 08/13/2026 AND ADS.SCL = 80 AND DSP.DS = SUS',
        required: ['STU.ID', 'Total Rcds'],
        ordered: false,
        question: {
          text: 'Why does the condition need DSP.DS = SUS?',
          options: [
            'Each row is one disposition, and a suspended incident has other dispositions too (a Parent Conference here), so without it they are counted',
            'DSP.DS is the date of the suspension',
            'Without it the query stops with an error',
          ],
          answer: 0,
          explain: 'With DSP in the path, one row is one disposition. A suspended incident here also has a PC (Parent Conference) disposition. DSP.DS = SUS keeps only the suspensions; SS is Saturday School, not a suspension. CHS leaves SuspTag (DSP.ST) blank, so the code is how to find them.',
        },
      },
      {
        task: 'In the practice data a suspension that was extended has two SUS dispositions, so the count above counts that incident twice. Show one row per suspension incident instead: add ADS.SQ after STU.ID, in the fields and after BY.',
        hint: 'TOTAL STU ADS DSP STU.ID ADS.SQ BY STU.ID ADS.SQ IF ... with the same three conditions. ADS.SQ numbers each student\u2019s incidents.',
        solution: 'TOTAL STU ADS DSP STU.ID ADS.SQ BY STU.ID ADS.SQ IF ADS.DT >= 08/13/2026 AND ADS.SCL = 80 AND DSP.DS = SUS',
        required: ['STU.ID', 'ADS.SQ', 'Total Rcds'],
        ordered: false,
        question: {
          text: 'How does the combiner get each student\u2019s number of suspension events from this result?',
          options: [
            'It counts the student\u2019s rows: each row is one incident',
            'It adds up the student\u2019s Total Rcds',
            'It reads Total Rcds from the student\u2019s first row',
          ],
          answer: 0,
          explain: 'Each row is one incident with at least one SUS disposition. Total Rcds counts that incident\u2019s SUS dispositions, which is 2 for an extended suspension, so adding it up would count the incident twice.',
        },
        afterPass: 'If no incident in your Aeries has two SUS dispositions, this export and the one before give the same counts. The export with ADS.SQ is right either way.',
      },
      {
        task: 'List each student\u2019s full-day absences and tardies for this year at CHS: STU.ID, AHS.AB and AHS.TD, for the year 2026-2027 and school 80.',
        hint: 'LIST STU AHS, the three fields, then IF AHS.YR = 2026-2027 AND AHS.SCL = 80. AHS has one row per student, year and school.',
        solution: 'LIST STU AHS STU.ID AHS.AB AHS.TD IF AHS.YR = 2026-2027 AND AHS.SCL = 80',
        required: ['STU.ID', 'AHS.AB', 'AHS.TD'],
        ordered: false,
      },
    ],
  },
  {
    id: 19,
    title: 'Tier II: the student list and Y/N columns',
    optional: true,
    unlockAfter: 8,
    intro:
      'The rest of the Tier II student export is one row per student: Student ID, names, grade, student email and counselor, plus Y/N columns for EL, MKV (homeless), 504, IEP and LTEL. A LIST returns only the students who have a matching record: the combiner marks those Y and everyone else N. STU.CNS is the counselor\u2019s staff number, not a name. STU.LF is the language fluency code, 1 to 4 in your Aeries; that 3 means English Learner is an assumption to check. PGMS holds program status and LAC the Long Term English Learner flag. For IEP, see exercise 15.',
    example: { query: 'LIST STU LN FN LF LF? IF GR = 9', note: 'Ninth graders with the fluency code and its description.' },
    steps: [
      {
        task: 'List every student with ID, LN, FN, GR, SEM (student email) and CNS (counselor).',
        hint: 'One table, so no table codes: LIST STU and the six fields.',
        solution: 'LIST STU ID LN FN GR SEM CNS',
        required: ['ID', 'LN', 'FN', 'GR', 'SEM', 'CNS'],
        ordered: false,
        afterPass: 'CNS is a number. The combiner turns it into a name with a list you type once, from TOTAL STU CNS BY CNS.',
      },
      {
        task: 'List the English learners, LF = 3: ID and LF.',
        hint: 'LIST STU ID LF IF LF = 3',
        solution: 'LIST STU ID LF IF LF = 3',
        required: ['ID', 'LF'],
        ordered: false,
      },
      {
        task: 'List the students in the Homeless Program (McKinney-Vento): STU.ID and PGMS.P6.',
        hint: 'LIST STU PGMS, then the two fields, then IF PGMS.P6 = Y. Some PGMS records have P6 blank, so the condition matters.',
        solution: 'LIST STU PGMS STU.ID PGMS.P6 IF PGMS.P6 = Y',
        required: ['STU.ID', 'PGMS.P6'],
        ordered: false,
      },
      {
        task: 'List the students with a 504 Accommodation Plan: STU.ID and PGMS.P1.',
        hint: 'The same path as the last step, with P1 in place of P6.',
        solution: 'LIST STU PGMS STU.ID PGMS.P1 IF PGMS.P1 = Y',
        required: ['STU.ID', 'PGMS.P1'],
        ordered: false,
        afterPass: 'These are the same students as the active 504 plans in exercise 15 (FOF), so either table can fill the 504 column.',
      },
      {
        task: 'List the long-term English learners: STU.ID and LAC.LT.',
        hint: 'LIST STU LAC, then the two fields, then IF LAC.LT = Y.',
        solution: 'LIST STU LAC STU.ID LAC.LT IF LAC.LT = Y',
        required: ['STU.ID', 'LAC.LT'],
        ordered: false,
        question: {
          text: 'An English learner is not in this list. What goes in their LTEL column?',
          options: ['N', 'Y, because every English learner is long-term', 'Blank, because Aeries has no answer'],
          answer: 0,
          explain: 'LTEL is Y only for the students the query lists. Everyone else, English learner or not, is N.',
        },
      },
    ],
  },
];

export function stepKey(exerciseId: number, stepIndex: number): string {
  return `${exerciseId}.${stepIndex}`;
}

export function exerciseDone(ex: Exercise, done: Record<string, boolean>): boolean {
  return ex.steps.length > 0 && ex.steps.every((_, i) => done[stepKey(ex.id, i)]);
}

export function exerciseLocked(ex: Exercise, done: Record<string, boolean>): boolean {
  if (ex.later) return true;
  if (ex.unlockAfter === undefined) return false;
  const prereq = EXERCISES.find((e) => e.id === ex.unlockAfter);
  return !prereq || !exerciseDone(prereq, done);
}
