import { useMemo, useState } from 'react';
import { ABS_CODES, BASES, FIELDS_BY_TABLE, MATH_ITEMS, NOT_SIMULATED_FIELDS, SIMULATED_TABLES, SPECIAL_ITEMS, STU_FIELDS, sourceLabel, TABLES } from '../engine/schema';
import { COURSE_LIST } from '../data/courses';
import { TCH_RECS } from '../data/schedule';
import type { SourceTag } from '../engine/types';
import { LAB_TODAY } from '../data/helpers';
import { isoToUs } from '../engine/schema';

function SourceBadge({ tag }: { tag: SourceTag }) {
  return <span className={`tag tag-${tag.toLowerCase()}`}>{sourceLabel(tag)}</span>;
}

/** Real tables the lab recognizes but does not simulate (from the table list), for the Not simulated section. */
const NOT_SIMULATED_TABLES = TABLES.filter((t) => !t.simulated).map((t) => `${t.code} (${t.description})`);
/** Real fields the lab does not have (from the Beginning Query examples and the Tier II Db Defs screens), written TABLE.FIELD. */
const NOT_SIMULATED_FIELD_LIST = Object.entries(NOT_SIMULATED_FIELDS)
  .map(([table, fields]) => Object.entries(fields ?? {}).map(([code, name]) => `${table}.${code}${name ? ` (${name})` : ''}`).join(', '))
  .join('; ');

const SYNTAX: { rule: string; tag: SourceTag; note?: string }[] = [
  { rule: 'A query is: command, table, fields, BY sort fields, IF condition. Every entry is separated by a space.', tag: 'Official', note: 'Beginning Query, Advanced Query' },
  { rule: 'LIST displays records. TOTAL counts them.', tag: 'Official', note: 'Beginning Query' },
  { rule: 'With no BY, students sort by last name, then first name. Only active students appear unless Include Inactive Students is ticked.', tag: 'Official', note: 'Beginning Query' },
  { rule: 'A student is active when STU.TG is blank. Aeries calls TG the Status field. The lab uses the code I for an inactive student.', tag: 'Official', note: 'Blank = active is documented. The code I is Simulator-assumed (the article gives no inactive code).' },
  { rule: 'Comparison symbols: = # > >= < <= : ; (equals, not equal, greater, greater or equal, less, less or equal, contains, not contains).', tag: 'Official', note: 'Comparison panel on the Query screen' },
  { rule: 'AND and OR join conditions, and parentheses group them. AND is applied before OR; parentheses override.', tag: 'Assumed', note: 'The Aeries articles show AND and OR but do not state precedence.' },
  { rule: 'A blank value is written " " (a quoted space). A number or date is never blank.', tag: 'Official', note: 'Quoted blank appears in the Beginning Query examples. "Never blank" for numbers is Simulator-assumed.' },
  { rule: 'Text in quotes is always text. Curly quotes are converted to straight quotes.', tag: 'Assumed' },
  { rule: 'A bare word on the right of a symbol is a field code if it matches one in STU (so PG ; LN compares two fields), otherwise it is text. The lab shows a note when it makes that choice.', tag: 'Assumed', note: 'PG ; LN is an Aeries example; the word-resolution rule is the simulator’s.' },
  { rule: 'A value written TABLE.FIELD whose first part is a table code (STU.LN, GRD.M1, TCH.TE) is always read as a field. It must be a field of a table in the query\u2019s path, or the query stops with a message saying what is wrong, as it would in the field list. To compare with text that looks like that, such as an att.net email domain, put it in quotes. Other words with a dot, such as AOL.COM, are text.', tag: 'Assumed', note: 'The Aeries articles read do not say what happens to an invalid field code after IF. The lab refuses rather than silently comparing with the text, which made = return nothing and # return everything.' },
  { rule: 'Text comparisons ignore upper and lower case. Numbers compare as numbers and dates compare as dates, written MM/DD/YYYY.', tag: 'Assumed' },
  { rule: 'BY accepts several fields. DESC, REV or ^ after a field reverses that field. Ties keep the default order (last name, first name).', tag: 'Official', note: 'Reverse keywords: Advanced Query. Tie order is Simulator-assumed.' },
  { rule: 'TOTAL STU f1 f2 BY f1 f2 counts records for each combination. Every field in a TOTAL query must also be listed after BY.', tag: 'Official', note: 'Beginning Query, Intermediate Query' },
  { rule: 'This lab also requires BY to list the TOTAL fields in the same order as the field list, as every Aeries example does.', tag: 'Assumed', note: 'Neither article states an order rule; their examples always use the same order.' },
  { rule: 'A TOTAL result shows the count first, in a column headed Total Rcds, then one column for each field, headed with the field code (GR, DS) rather than the field description. TOTAL STU GR BY GR gives the columns Total Rcds and GR.', tag: 'Official', note: 'TOTAL STU GR BY GR and a TOTAL of DSP.DS from the user\u2019s own Aeries (12/11/2026). A field written with its table (DSP.DS) is headed with the code alone; headings of ? description columns and repeated codes in a TOTAL are Simulator-assumed.' },
  { rule: 'TOTAL STU with no fields and no BY gives one overall count, in the Total Rcds column.', tag: 'Assumed', note: 'The Aeries examples show TOTAL with fields; the no-field form is the simulator\u2019s.' },
  { rule: 'STU.NM shows "Last, First". STU.MI shows the first letter of the middle name. Neither can be used in TOTAL or after IF. Both NM and STU.NM are accepted.', tag: 'Official', note: 'Restrictions: Intermediate Query. Accepting both spellings, and the same limits for MI, are Simulator-assumed.' },
  { rule: 'Date functions follow a date field: .DAY, .MONTH, .YEAR, and .YEARS (years from the date to today). They work in the field list and after IF, as in IF STU.BD.MONTH = 12. Date fields include STU.BD, ATT.DT, CSE.ED, CSE.XD, TST.TD, ADS.DT, the DSP dates and the FOF dates.', tag: 'Official', note: 'Intermediate Query and the user manual show IF STU.BD.MONTH = 12. Using them after BY and in TOTAL is Simulator-assumed. A date never entered counts as 0. The lab counts completed years as of a fixed today.' },
  { rule: `"Today" is fixed at ${isoToUs(LAB_TODAY)} so age answers never change from one day to the next.`, tag: 'Assumed', note: 'Real Aeries uses the current date.' },
  { rule: 'Result grid: click a column header to sort ascending, again for descending, again to clear. Each column has a Filter and a Clear. Results show 400 records per page. In Aeries 400 is the default, and the page size can be changed at the bottom of the results window; the lab always uses 400.', tag: 'Official', note: 'Beginning Query (default 400, page size can be changed) and Intermediate Query. The filter keeps rows containing the typed text (Simulator-assumed).' },
  { rule: 'Each LIST result column is headed with its field description (Last Name, Student ID, StuEmail). When a description repeats, the later columns are numbered: STU has three fields described Extn, headed Extn, Extn1 and Extn2. The lab adds the field code in small type under each heading.', tag: 'Official', note: 'LIST STU headings and the Db Defs print for STU from the user\u2019s own Aeries (12/08/2026). Numbering repeats across tables the same way (STU.SN and SEC.SN headed Student# and Student#1), and the headings of math and ? description columns are Simulator-assumed. TOTAL results are headed differently (see above).' },
  { rule: 'LIST STU with no fields lists every student field: more than 200 columns, from School to Date Timestamp. The lab lists the 16 student fields it simulates, in the same order.', tag: 'Official', note: 'LIST STU headings from the user\u2019s own Aeries (225 columns, 12/08/2026).' },
  { rule: 'Table-qualified fields such as STU.LN are accepted in a single-table query.', tag: 'Assumed' },
  { rule: 'A multi-table query is LIST or TOTAL, then STU, then related tables in order: LIST STU SEC MST CRS TCH ... Each table must relate to a table before it in the path, not necessarily the one right before it: in STU SEC MST CRS TCH, TCH relates to MST. STU relates to SEC, GRD, ATT, TCH, AHS, IDN, CSE, FOF, CON, TST, FLG, ADS, LAC and PGMS; SEC to MST and CRS; MST to CRS and TCH; GRD to CRS, TCH and MST; IDN to CSE, AHS, FOF, CON, TST, FLG, ADS, LAC and PGMS; FOF to FAP; ADS to DSP. The Aeries Tables list shows only the tables related to the last table you chose; the lab\u2019s list shows every table you can add.', tag: 'Official', note: 'Aeries Table Relations article: STU SEC MST works and STU MST SEC does not, and the Tables list changes to the tables related to the last table chosen. The article does not state the rule for a table further back; Aeries example queries settle it: STU TCH AHS (Attendance queries) adds AHS, which relates to STU but not TCH, and STU SEC MST CRS TCH and STU GRD CRS TCH add TCH, which relates to MST and GRD but not CRS. The Related Tables lists in the user\u2019s Db Defs prints (12/11/2026) confirm STU to SEC and GRD (SC, SN), SEC to MST (SC, SE), MST and GRD to CRS (CN), MST and GRD to TCH (SC, TN), SEC to CRS (CN), GRD to MST (SC, SE), STU and IDN to CSE, AHS, FOF, CON, TST and FLG (Student ID). The Db Defs screens for ADS, DSP, LAC and PGMS (12/11/2026) give STU and IDN to ADS, LAC and PGMS (Student ID) and ADS to DSP (PID, SQ). Each link is offered only in the direction that keeps a row to one student, so MST, TCH and CRS never lead back to GRD, ATT or CSE. AHS, IDN, CSE, FOF and FAP chains come from the Attendance and Special Education articles.' },
  { rule: 'When a chain breaks (LIST STU MST SEC ...), Aeries does not show an error: the query runs and says "Your query does not return any data!" The lab does the same and adds a note naming the table that does not relate.', tag: 'Official', note: 'The Table Relations article shows a broken chain returning that message.' },
  { rule: 'A path can start at STU, MST, CRS or TCH (Aeries lets any table come first; LIST MST CRS TCH is a documented query). Starting at MST, CRS or TCH has no students in it: STU fields are rejected, one row is one section, and KEEP and SKIP stay STU only. From CRS the next table is MST (every section of the course); from TCH it is MST (the teacher\u2019s sections). Other first tables (SEC, GRD, ATT ...) are not simulated.', tag: 'Aeries-hosted', note: 'LIST MST CRS TCH and LIST CRS MST TCH appear in the Aeries Scheduling Queries article. Which joins work from each start is partly Simulator-assumed.' },
  { rule: 'STU TCH links each student to their own teacher through the student\u2019s teacher number (STU.CU). A student whose CU is 0 has no teacher and gets no row. After a class table (MST or GRD) TCH is the class teacher instead.', tag: 'Aeries-hosted', note: 'STU TCH appears in many Aeries class-list and birthday-by-teacher queries; the STU.CU link is shown by the attendance query that compares ATT.TN with STU.CU.' },
  { rule: 'When a table relates to more than one earlier table, it joins to the nearest one. TCH after MST or GRD (STU SEC MST TCH, STU SEC MST CRS TCH, STU GRD TCH) is the class teacher; TCH with only STU or SEC before it (STU TCH, STU SEC TCH) is the student\u2019s own teacher (STU.CU). A table that relates only to STU (GRD, ATT, CON, TST ...) joins to the student wherever it appears: STU SEC GRD lists every class with every grade record of the same student.', tag: 'Assumed', note: 'Aeries does not document which link it uses when several fit. The nearest one matches every Aeries example: STU SEC MST CRS TCH and STU GRD CRS TCH are class-teacher queries.' },
  { rule: 'A teacher is identified by school code plus teacher number (TCH.SC and TCH.TN), so in a district with several schools a teacher number belongs to one school. The lab has one school, 80. STU TCH links TCH.SC to STU.SC and TCH.TN to STU.CU (Tchr Num), so it finds the teacher at the student\u2019s school.', tag: 'Official', note: 'Relationships in the Db Defs print for STU from the user\u2019s own Aeries (12/08/2026): TCH SC, TN to STU SC, CU.' },
  { rule: 'MST TCH and GRD TCH look the teacher up at the class\u2019s school, and TCH MST lists only the sections at the teacher\u2019s school.', tag: 'Official', note: 'Related Tables in the user\u2019s Db Defs prints for MST, GRD and TCH (12/11/2026): TCH SC, TN to MST SC, TN and to GRD SC, TN.' },
  { rule: 'STU AHS adds yearly attendance totals (EN days enrolled, PR present, AB absent, AU unexcused, TD tardies). STU TCH AHS also works. STU FOF lists 504 plans and STU FOF FAP adds the accommodations (one row each). CSE (special education) follows STU or IDN: STU CSE, STU IDN CSE, or STU TCH IDN CSE. IDN links to the student by Student ID (IDN.ID to STU.ID); the lab gives it no fields of its own.', tag: 'Aeries-hosted', note: 'Chains copied from the Aeries Attendance and Special Education query articles. The IDN link is from the Relationships in the user\u2019s Db Defs print for STU (12/08/2026), and the IDN to CSE link (ID) from the prints for IDN and CSE (12/11/2026). IDN\u2019s own fields (ID Number, the names, Birthdate, State ID ...) are not simulated. All IEP, 504 and attendance values here are invented.' },
  { rule: 'Each 504 accommodation (FAP) belongs to one plan (FOF). A student can have an ended plan and an active plan, and STU FOF FAP shows each plan with its own accommodations only, so IF FOF.ED = NULL lists just the active plan\u2019s. An accommodation links to its plan by Student ID and the plan\u2019s sequence number (FAP ID, SQ to FOF ID, SQ). The lab keeps the sequence number internal: FOF.SQ and FAP.SQ are not fields here.', tag: 'Official', note: 'Related Tables in the user\u2019s Db Defs prints for FOF and FAP (12/11/2026). The Aeries 504 example LIST STU FOF FAP ... IF FOF.SD # NULL AND FOF.ED = NULL filters accommodations through the plan.' },
  { rule: 'STU CON lists the parents and guardians of each student (CON.EM E-Mail, CON.CP Cell Phone, CON.TL Telephone, CON.PC Primary Contact Y or N, CON.OR Contact Order, CON.RL Relation, CON.CD Record Type). STU TST lists test records, linked by Student ID (TST.PID = STU.ID); the Summative ELPAC overall level is TST.PL on the record with TST.ID = ELPAC and TST.PT = 0. STU FLG lists red flags; FLG.TC names the flagged table (ADS, ATT, CNF, CON, DOC, FEE, IMM, MED, MHS, MNO, PGM, RAL, SEC, STU, VIS), and MED is a medical alert. For a Y or N column, list the students who have a record and treat everyone else as N.', tag: 'Aeries-hosted', note: 'CON fields come from the Aeries Contacts and ParentSquare mapping articles, with their descriptions, types and the Student ID link (CON.PID) confirmed by the user\u2019s Db Defs print for CON (12/11/2026); TST.ID, PT, PL and SS from the Aeries Test Specific Information - ELPAC article, with every TST field description, type and the Student ID link confirmed by the user\u2019s Db Defs print for TST (12/11/2026); FLG from the Medical queries article. The user\u2019s Db Defs print calls FLG the Red Flag Table, describes FLG.TC as Tbl (4 characters) and has no FLG.TX, so the lab has none. The FLG.TC values come from the user\u2019s own Aeries (12/11/2026); the practice flags are MED (medical alert), ATT and FEE, so a list of medical alerts needs IF FLG.TC = MED. Which CON.CD code means parent, and whether a MED flag is the right health Y/N, are Simulator-assumed. All people, emails and phone numbers are invented.' },
  { rule: 'NULL tests for a date that was never entered: FOF.ED = NULL finds active 504 plans, # NULL finds ended ones. A blank text value is still " ". A date never entered matches no comparison with a date (IF FOF.ED < 01/01/2027 leaves it out), and its date parts show blank.', tag: 'Aeries-hosted', note: 'Aeries queries use both = NULL and = " ".' },
  { rule: 'A question mark right after a code field (CSE.DI?, ATT.AL?, FOF.MT?, FAP.CD?, ADS.CD?, DSP.DS?, LF?) adds the description of the code. It works in the field list only, with no space before the ?, and not in a TOTAL query: to see each code once with its description, LIST the code and its ? sorted BY the code and read the first row of each code.', tag: 'Aeries-hosted', note: 'ADS.CD?, ATT.CD? and similar appear in the Aeries query articles. The user\u2019s own Aeries rejected TOTAL STU ADS DSP DSP.DS DSP.DS? BY DSP.DS DSP.DS? and accepted LIST STU ADS DSP DSP.DS DSP.DS? BY DSP.DS (12/11/2026). Refusing ? after BY or IF in a LIST, and which fields have a code list here, are Simulator-assumed.' },
  { rule: 'Math goes between (( and )) in a LIST field list: (( 1.0 * AHS.PR/AHS.EN * 100 )). It supports + - * / and ( ), with or without spaces around them, so AHS.PR/AHS.EN and AHS.PR / AHS.EN are the same. Put a space after (( and before )). Two whole numbers divide to a whole number (SQL behavior), and a number written with a decimal point makes the result a decimal. Dividing by zero is an error, so queries add IF AHS.EN # 0. Math cannot be used after BY or IF or in TOTAL here.', tag: 'Aeries-hosted', note: 'The pattern comes from the Aeries attendance-percentage queries, which write the division both as AHS.PR/AHS.EN and as AHS.PR / AHS.EN. Requiring the space after (( and before )) is Simulator-assumed: every Aeries example has one. Whole-number division and the exact error text are Simulator-assumed from SQL. CAST, LEFT and other SQL functions are not simulated.' },
  { rule: 'MST.SM (Semester) is the term: Y (year-long), F (fall) or S (spring). Which course gets which is invented. A spring class has no marks until 3rd Prg (M6), so on the lab\u2019s today its marks are blank; this fall\u2019s classes are IF MST.SM # S.', tag: 'Official', note: 'The values Y, F and S are confirmed by the user\u2019s own Aeries (12/11/2026), and the Db Defs print for MST names SM Semester, 1 character. The meanings (year-long, fall, spring) are confirmed by the user; MST.SM = F for the fall term also appears in Aeries Scheduling queries. That a spring class\u2019s M1 is blank and its marks start in M6 is from the user\u2019s Aeries (2025-2026 data, 12/11/2026).' },
  { rule: 'In a multi-table query every field is written with its table (STU.LN, GRD.M1, MST.PD) in the field list, after BY and after IF. A bare field code is rejected with the qualified spelling suggested.', tag: 'Official', note: 'Aeries documents qualified fields, but a few published examples omit them. Requiring them everywhere is a documented simplification (Simulator-assumed).' },
  { rule: 'SEC, GRD and ATT join to STU on school code plus student number (in a district a student number belongs to one school; the lab has one school, 80). TST, FOF, FLG, AHS, CON, ADS, LAC and PGMS join on Student ID (TST.PID, FOF.ID, FLG.PID, AHS.ID, CON.PID, ADS.PID, LAC.ID and PGMS.ID = STU.ID), CSE joins to IDN on Student ID (CSE.ID = IDN.ID), and DSP joins to ADS on the incident (PID and SQ). A student with no related records gives no rows.', tag: 'Official', note: 'Related Tables in the user\u2019s Db Defs prints for SEC, GRD, ATT, TST, FOF, FLG, AHS, CON, IDN and CSE, and the Db Defs screens for ADS, DSP, LAC and PGMS (12/11/2026). The lab keeps these records by school and student number; every Student ID here belongs to one student, so the rows are the same. In Aeries an AHS row is one student, year and school, so a student who changed schools has a row for each; here every student has one.' },
  { rule: 'One row is one grade record (GRD), one attendance record (ATT) or one class (SEC). SEC links to MST by school and section (SC and SE); MST links to CRS by course (CN) and to TCH by school and teacher number (SC and TN); GRD carries its own course and teacher numbers. The results window shows the record count, and the student count when it differs. TOTAL STU GRD IF ... with no fields counts matching records.', tag: 'Assumed', note: 'The links are confirmed by the user\u2019s Db Defs prints for SEC, MST and GRD (12/11/2026). The record and student counts are the lab\u2019s own.' },
  { rule: 'Joined rows sort by student last name, then first name, then the first related table (GRD: period, course number, section; ATT: date, code; SEC: period, section). BY overrides this and ties keep that order.', tag: 'Assumed', note: 'Aeries does not document the default order for joined queries.' },
  { rule: 'Include Inactive Students applies to the STU side of a multi-table query.', tag: 'Assumed' },
  { rule: 'KEEP STU IF condition and SKIP STU IF condition (practice mode, unlocked after exercises 1 to 9). Run previews the matching students: KEEP shows the students kept, SKIP the students excluded. Filters stack, and every later LIST or TOTAL, including two-table queries, applies them to the STU side.', tag: 'Official', note: 'KEEP and SKIP page and Intermediate Query. Beginning Query says SKIP, KEEP and CHANGE are not available to teachers, and that CHANGE appears only with Mass Update permission to Query Change Command; the KEEP and SKIP page lists no prerequisites. Your own account may differ. Related tables after STU are not simulated (documented simplification).' },
  { rule: 'Some Query buttons appear only with the matching security permission: Load (QRY Read), Save (QRY Update), Letters and Letter Editor (TXT), Change (Query Change Command) and Db Defs (Database Definitions). Show SQL is for admin user types only. As a teacher you may not see Save or Load; this lab shows them to everyone.', tag: 'Official', note: 'Beginning Query (modified 11/19/2026). Showing Save and Load to everyone is the lab\u2019s choice.' },
  { rule: 'A KEEP or SKIP that matches no student is not added. Undo Last KEEP/SKIP removes only the newest filter; Reset clears all; New clears the editor and leaves the filters. A banner stays visible while any filter is active. The history is not saved between reloads.', tag: 'Assumed', note: 'In Aeries, data on every screen stays limited until you reset.' },
  { rule: 'The Keep Students bar above the results of a LIST STU creates a KEEP filter from those results, labeled "Kept from results". Aeries documents this bar and then redirects to the Student Profile page; the lab has no such page, so it stays here.', tag: 'Assumed', note: 'Intermediate Query article.' },
  { rule: 'Capstone (exercise 11, a simulator exercise, not a paste-ready Aeries query): run a STU GRD query for F marks, then open the separate analysis panel. It counts distinct failing class records per student and shows days present, days enrolled, attendance percent and F count.', tag: 'Assumed', note: 'The panel is the simulator\u2019s own; Aeries has no such screen.' },
  { rule: 'The panel flags only from the step 1 result: exactly the M1 = F records of the students in view (Include Inactive and KEEP/SKIP filters count). If the last STU GRD result has other marks, has F records missing or has no condition, the panel says how many records differ, shows no table and flags no one.', tag: 'Assumed', note: 'An intervention flag built from D marks or an unfiltered list would be wrong, so the panel refuses rather than counting what was run.' },
  { rule: 'The panel shows the query its result came from and the settings it ran with (Include Inactive, KEEP/SKIP filters, students in view). If you have run anything since, or changed those settings, it says so: it keeps reading that result until another LIST STU GRD query runs without errors.', tag: 'Assumed', note: 'So an earlier result is never mistaken for the latest query.' },
  { rule: 'Attendance percent is days present divided by days enrolled, modeled on AHS.PR and AHS.EN. Official Aeries percentage queries use (( 1.0 * AHS.PR/AHS.EN * 100 )) and guard with IF AHS.EN # 0. The lab parses that math and has an AHS table (see the math rule above); it invents no attendance-percent field. The capstone panel does its own arithmetic, separately from the query engine, from the same seeded figures as the practice AHS table.', tag: 'Official', note: 'Attendance Queries and Attendance History articles. The seeded day counts are Simulator-assumed.' },
  { rule: 'A student is flagged when attendance is at least 90.0% AND there are 2 or more F records. The unrounded ratio is compared, so 162/180 (90.0) is flagged, 161/180 (89.4) is not, and a value that only rounds up to 90.0 is not. Zero days enrolled shows \u201cn/a (0 days enrolled)\u201d and is never flagged.', tag: 'Assumed', note: 'The direction (regular attendance, several Fs) is the user\u2019s goal; the thresholds are Simulator-assumed.' },
  { rule: 'By default an F means an F in 1st Prg (GRD.M1), as in exercise 8.', tag: 'Assumed' },
  { rule: 'Real Aeries attendance percentages depend on how Attendance History is configured, which Aeries says should be updated nightly. Extended Student Fields based on attendance percentages depend on Analytics setup and ATT read permission.', tag: 'Official', note: 'Aeries attendance and extended-field articles.' },
  { rule: 'Exercise checks ignore KEEP and SKIP filters, so a filter can never make a correct answer fail.', tag: 'Assumed' },
  { rule: 'GRD has one mark field per grading period, M1 to M10 (Mark1 to Mark10): 1st Prg, 1st Qtr, 2nd Prg, 2nd Qtr, 1st Sem, 3rd Prg, 3rd Qtr, 4th Prg, 4th Qtr, 2nd Sem. Every class uses the same fields, so a spring class starts at M6. On the lab\u2019s today 1st Prg, 1st Qtr and 2nd Prg have posted, and M4 to M10 are blank.', tag: 'Official', note: 'From the user\u2019s own Aeries (12/11/2026): M1 to M10 exist and M11 does not, the grading period names and their order, and a spring class\u2019s blank M1. Mark1 and Mark2 are from the Db Defs print for GRD; the descriptions Mark3 to Mark10 are assumed to follow them. Which periods have posted comes from the CHS 2026-27 grade reporting schedule.' },
  { rule: 'The marks are A+, A, A-, B+, B, B-, C+, C, C-, D+, D, D-, F, F- and IP, or blank. F and F- both fail, so count failing marks with GRD.M3 : F (only F and F- contain F) or GRD.M3 = F OR GRD.M3 = F-; GRD.M3 = F misses F-. GRD.M1 : A (contains) matches A+, A and A-; GRD.M1 = A matches only A.', tag: 'Official', note: 'The mark list is from the GRD.M1 values in the user\u2019s own Aeries (12/11/2026). The D/F/I query-bank example uses :. In the practice data M3 has the whole list; M1 and M2 keep the lab\u2019s earlier marks, with IP in place of I.' },
  { rule: 'STU.LF (LangFlu) is the language fluency code: 1, 2, 3 or 4. The lab reads them as 1 English Only, 2 IFEP, 3 English Learner and 4 RFEP; use LF? for the description.', tag: 'Assumed', note: 'The codes 1 to 4 are from the user\u2019s own Aeries (12/11/2026). Their meanings are the usual Aeries ones and still need checking against the LangFlu drop-down.' },
  { rule: 'ADS (Assertive Discipline) has one row per discipline incident: ADS.SQ, DT (Date), CD (Code, an offense code; CD? gives its description), SCL (the school where it happened) and GR. It keeps incidents from every year and every school, so a count for this school year at CHS needs IF ADS.DT >= 08/13/2026 AND ADS.SCL = 80. DSP (Disposition Table) follows ADS with one row per disposition: SQ (the incident), SQ1, DS (Disposition; DS? gives its description), DY (Days), DD (Disposition date), ED (End date) and ST (SuspTag). At CHS a suspension is the disposition code SUS, and SuspTag is blank. Because each row is one disposition, TOTAL STU ADS DSP STU.ID BY STU.ID IF ... AND DSP.DS = SUS counts SUS dispositions; BY STU.ID ADS.SQ gives one row per suspension incident, so an incident with two SUS dispositions counts once.', tag: 'Official', note: 'Fields, descriptions, types and links are from the Db Defs screens for ADS and DSP in the user\u2019s own Aeries (12/11/2026). The disposition codes (ACT-P, ARR, BhvAca, CAMBEA, COU, INT, PC, PN, RP, SS, SUS, WARN), SUS as the suspension code and the blank SuspTag are from the user\u2019s counts and checks (12/11/2026), which also show that CHS fills DSP. The descriptions DS? shows (Suspension, Saturday School, Parent Conference and the rest) are from the user\u2019s Aeries too. ADS also has its own DS, DY, DD, ED and ST fields, which the lab does not simulate. The offense codes, the other school (60), the extended suspension with two SUS dispositions and every incident are invented. DIS (Discipline Data) is a second discipline table that the lab does not simulate.' },
  { rule: 'LAC (Language Assessment) has one record per assessed student: LAC.LT (Long Term English Learner) and LAC.YEL (Years as EL in a US School). PGMS (Program and Authorization Status) has one record per student with a program status: PGMS.P1 (504 Accommodation Plan) and PGMS.P6 (Homeless Program, McKinney-Vento). A record alone is not a Y: list the students with IF LAC.LT = Y or IF PGMS.P6 = Y, and treat everyone else as N.', tag: 'Official', note: 'Fields, descriptions, types and the Student ID links are from the Db Defs screens for LAC and PGMS in the user\u2019s own Aeries (12/11/2026). Y as the value, which students have a record, and every value are Simulator-assumed until a count in your Aeries shows the real values. PGMS.P1 is Y here for exactly the students with an active 504 plan in FOF.' },
  { rule: 'ATT.AL (All day) is the all-day attendance code. ATT.DT (Date) is the attendance date, written MM/DD/YYYY and compared as a date. Period-attendance codes A0 to A9 (Per0 to Per9) give "Period attendance is not simulated."', tag: 'Official', note: 'ATT.AL and A0 to A9: Aeries attendance page. Descriptions and types: the user\u2019s Db Defs print for ATT (12/11/2026).' },
  { rule: '"Invalid table code", "Your query does not return any data!" and the status lines "Enter Command", "Enter table code", "Enter related table code, or field code(s), or BY, or IF or RUN QUERY" and "Enter more field code(s), or BY, or IF or RUN QUERY" use Aeries wording. Other messages use simulator wording and are labeled that way.', tag: 'Official', note: 'Beginning Query; Session 250 notes' },
];

const SOURCES: { name: string; url?: string; tag: SourceTag; note?: string }[] = [
  { name: 'Beginning Query', url: 'https://support.aeries.com/support/solutions/articles/14000081220-beginning-query', tag: 'Official' },
  { name: 'Intermediate Query', url: 'https://support.aeries.com/support/solutions/articles/14000081226-intermediate-query', tag: 'Official' },
  { name: 'Advanced Query', url: 'https://support.aeries.com/support/solutions/articles/14000081422-advanced-query', tag: 'Official' },
  { name: 'Aeries Table Relations', url: 'https://support.aeries.com/support/solutions/articles/14000081216-aeries-table-relations', tag: 'Official' },
  { name: 'Database Definitions', url: 'https://support.aeries.com/support/solutions/articles/14000082552-database-definitions', tag: 'Official' },
  { name: 'Query SKIP and KEEP Commands', url: 'https://support.aeries.com/support/solutions/articles/14000154686-query-skip-and-keep-commands', tag: 'Official', note: 'KEEP and SKIP practice mode' },
  { name: 'Query Save or Load', url: 'https://support.aeries.com/support/solutions/articles/14000081469-query-save-or-load', tag: 'Official' },
  { name: 'Extended Student Fields for Query', url: 'https://support.aeries.com/support/solutions/articles/14000098595-extended-student-fields-for-query', tag: 'Official' },
  { name: 'Student status (STU.TG)', url: 'https://support.aeries.com/support/solutions/articles/14000069804', tag: 'Official', note: 'Blank is the active code' },
  { name: 'Student Attendance (flex; ATT.AL)', url: 'https://support.aeries.com/support/solutions/articles/14000115895', tag: 'Official', note: 'Attendance (ATT) and the all-day code' },
  { name: 'Aeries Query category index', url: 'https://support.aeries.com/support/solutions/14000072602', tag: 'Official' },
  { name: 'Contacts', url: 'https://support.aeries.com/support/solutions/articles/14000072131-contacts', tag: 'Aeries-hosted', note: 'Contact (CON) field codes' },
  { name: 'Test Specific Information - ELPAC', url: 'https://support.aeries.com/support/solutions/articles/14000086974-test-specific-information-elpac', tag: 'Aeries-hosted', note: 'TST.ID, TST.PT and TST.PL for the Summative ELPAC' },
  { name: 'Medical/Health/Well-Being Queries', url: 'https://support.aeries.com/support/solutions/articles/14000094601-medical-health-well-being-queries', tag: 'Aeries-hosted', note: 'FLG and the other medical tables' },
  { name: 'Sample Queries/Query Banks', url: 'https://support.aeries.com/support/solutions/articles/14000095910-sample-queries-query-banks', tag: 'Aeries-hosted', note: 'Aeries says these queries came from various sources and must be verified' },
  { name: 'Student Data Management, Scheduling, Gradebook, Discipline, Medical and Special Education query banks', tag: 'Aeries-hosted', note: 'Pages Manuel copied from the Aeries support site. Used for table chains, field codes and example patterns' },
  { name: 'Grade Reporting Queries', url: 'https://support.aeries.com/support/solutions/articles/14000094528-grade-reporting-queries', tag: 'Aeries-hosted' },
  { name: 'Attendance Queries', url: 'https://support.aeries.com/support/solutions/articles/14000094509-attendance-queries', tag: 'Aeries-hosted' },
  { name: 'Grades GRD (4/25/2024 session index)', url: 'https://support.aeries.com/support/solutions/articles/14000150573-grades-grd-4-25-2024', tag: 'Aeries-hosted', note: 'An index page; its PDF has not been read, so it gives no GRD field list' },
  { name: 'Db Defs (Database Definitions) prints from the user\u2019s Aeries', tag: 'Official', note: 'Field names, descriptions, data types and Related Tables: STU (12/08/2026); SEC, MST, CRS, TCH, GRD, TST, FOF, FAP, FLG, ATT, AHS, IDN, CSE and CON (12/11/2026); and screens for ADS, DSP, DIS, LAC, LAS, PGMS and PGM (12/11/2026)' },
  { name: 'Grading periods and marks from the user\u2019s Aeries', tag: 'Official', note: 'The grading period names, M1 to M10, the mark list and the LangFlu codes 1 to 4 (12/11/2026)' },
  { name: 'Coalinga High School Grade Reporting Schedule 2026-27', tag: 'Official', note: 'Which grading periods have posted by the lab\u2019s today, and the first day of school (08/13/2026)' },
  { name: 'Query screen screenshots from the user', tag: 'Official', note: 'Fixed interface text only: panels, buttons, status line, field codes and descriptions' },
  { name: 'AeriesCon Session 250: Basics of Query', tag: 'Official', note: 'Lesson order' },
  { name: 'Riverside USD Intermediate Query PDF', tag: 'Secondary', note: 'Examples only' },
  { name: 'Pasted SQL Server attendance script', tag: 'Secondary', note: 'SQL, not Aeries Query. Informs the attendance data model only' },
];

const NOT_READ = [
  'The Aeries training video needs a sign-in, so it could not be watched or read.',
  'The Riverside Field Cheat Sheet PDF has no extractable text.',
  'The Ask Aeries Grades GRD PDF has not been read. The GRD fields the lab uses are confirmed by the user\u2019s Db Defs print instead.',
];

export function Reference() {
  const [q, setQ] = useState('');
  const fields = useMemo(() => {
    const s = q.trim().toLowerCase();
    const all = Object.values(FIELDS_BY_TABLE).flat();
    if (!s) return all;
    return all.filter((f) => `${f.table}.${f.code}`.toLowerCase().includes(s) || f.description.toLowerCase().includes(s));
  }, [q]);

  return (
    <div className="reference">
      <section className="card" aria-labelledby="ref-fields">
        <h2 id="ref-fields">Field reference</h2>
        <p className="fine">
          Codes, descriptions and types come from the Db Defs prints in the user&apos;s own Aeries (Official). Example values come from the lab&apos;s invented data. The real STU
          table has about 250 fields; this lab simulates {FIELDS_BY_TABLE.STU.length} of them ({STU_FIELDS.length} show by default), plus {FIELDS_BY_TABLE.GRD.length} GRD, {FIELDS_BY_TABLE.ATT.length} ATT,{' '}
          {FIELDS_BY_TABLE.SEC.length} SEC, {FIELDS_BY_TABLE.MST.length} MST, {FIELDS_BY_TABLE.CRS.length} CRS, {FIELDS_BY_TABLE.TCH.length} TCH, {FIELDS_BY_TABLE.AHS.length} AHS, {FIELDS_BY_TABLE.CSE.length} CSE,{' '}
          {FIELDS_BY_TABLE.FOF.length} FOF, {FIELDS_BY_TABLE.FAP.length} FAP, {FIELDS_BY_TABLE.CON.length} CON, {FIELDS_BY_TABLE.TST.length} TST, {FIELDS_BY_TABLE.FLG.length} FLG, {FIELDS_BY_TABLE.ADS.length} ADS,{' '}
          {FIELDS_BY_TABLE.DSP.length} DSP, {FIELDS_BY_TABLE.LAC.length} LAC and {FIELDS_BY_TABLE.PGMS.length} PGMS fields (IDN has none here). Real tables have more fields than these. In a multi-table query, write each field with its table: STU.LN, MST.PD, TCH.TE.
        </p>
        <label htmlFor="field-search" className="sr-only">
          Search fields
        </label>
        <input id="field-search" className="search" type="search" placeholder="Search by code or description" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="table-scroll" tabIndex={0} aria-label="Field reference table">
          <table className="ref-table">
            <thead>
              <tr>
                <th scope="col">Code</th>
                <th scope="col">Description</th>
                <th scope="col">Simulated as</th>
                <th scope="col">Example</th>
                <th scope="col">Source</th>
              </tr>
            </thead>
            <tbody>
              {fields.map((f) => (
                <tr key={f.code}>
                  <th scope="row" className="mono">
                    {f.table === 'STU' ? f.code : `${f.table}.${f.code}`}
                  </th>
                  <td>{f.description}</td>
                  <td>
                    {f.type} &middot; {f.typeNote}
                  </td>
                  <td className="mono">{f.example}</td>
                  <td>
                    <SourceBadge tag={f.source} />
                  </td>
                </tr>
              ))}
              {fields.length === 0 ? (
                <tr>
                  <td colSpan={5}>No simulated field matches.</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <p className="fine">
          Tables: {TABLES.map((t) => `${t.code} (${t.description})${t.simulated ? '' : ', not simulated'}`).join('; ')}.
        </p>
      </section>

      <section className="card" aria-labelledby="ref-special">
        <h2 id="ref-special">Special characters and math</h2>
        <div className="table-scroll" tabIndex={0} aria-label="Special characters table">
          <table className="ref-table">
            <thead>
              <tr>
                <th scope="col">Item</th>
                <th scope="col">What it does</th>
                <th scope="col">In this lab</th>
              </tr>
            </thead>
            <tbody>
              {[...SPECIAL_ITEMS, ...MATH_ITEMS].map((s) => (
                <tr key={s.token}>
                  <th scope="row" className="mono">
                    {s.token}
                  </th>
                  <td>
                    {s.description}. {s.note}
                  </td>
                  <td>{s.simulated ? 'Simulated' : 'Not simulated'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card" aria-labelledby="ref-abs">
        <h2 id="ref-abs">Attendance codes (ABS)</h2>
        <p className="fine">
          Copied from the ABS (Absence Codes) table in the user&apos;s own Aeries. ATT.AL holds one of these codes. Each school has its own ABS list (Db Defs links ABS SC, CD to ATT SC, AL); this is the list for the lab&apos;s one school, 80. Whether a code counts as an absence is a
          setting on each ABS record that this lab does not model, so any grouping of codes is Simulator-assumed. Period codes A0 to A9 are not simulated.
        </p>
        <div className="table-scroll" tabIndex={0} aria-label="Attendance codes table">
          <table className="ref-table">
            <thead>
              <tr>
                <th scope="col">Code</th>
                <th scope="col">Description</th>
                <th scope="col">Abbr</th>
              </tr>
            </thead>
            <tbody>
              {ABS_CODES.map((c) => (
                <tr key={c.code}>
                  <th scope="row" className="mono">
                    {c.code}
                  </th>
                  <td>{c.description}</td>
                  <td className="mono">{c.abbr}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card" aria-labelledby="ref-courses">
        <h2 id="ref-courses">Invented courses, teachers and sections (GRD, SEC, MST, CRS and TCH data)</h2>
        <p className="fine">
          The lab has one school, 80 (Coalinga High School), with periods 1 to 7 and a period 8 that holds only after-school athletics. Course numbers, titles and teacher names are
          invented (Simulator-assumed). Every student, teacher and record in it is invented. Teacher number 0 is a placeholder. Each class gets a section number (MST.SE), in period, course order; core academic courses run all year (MST.SM = Y) and electives, PE and athletics run one semester, fall (F) or spring (S). Y, F and S are the values the user&apos;s Aeries uses; which course gets which is invented. Rooms, first names and email addresses (all ending @practice.invalid) are invented too.
        </p>
        <div className="table-scroll" tabIndex={0} aria-label="Courses table">
          <table className="ref-table">
            <thead>
              <tr>
                <th scope="col">GRD.CN</th>
                <th scope="col">Title</th>
                <th scope="col">GRD.TN</th>
                <th scope="col">Grades</th>
              </tr>
            </thead>
            <tbody>
              {COURSE_LIST.map((c) => (
                <tr key={c.cn}>
                  <th scope="row" className="mono">
                    {c.cn}
                  </th>
                  <td>{c.title}</td>
                  <td className="mono">{c.tn}</td>
                  <td>{c.grades}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="fine">Teachers: {TCH_RECS.map((t) => `${t.tn} ${t.te}`).join('; ')}.</p>
      </section>

      <section className="card" aria-labelledby="ref-syntax">
        <h2 id="ref-syntax">Supported syntax</h2>
        <p className="fine">Every rule carries a source tag. Official rules come from Aeries articles or screens. Simulator-assumed rules are the lab&apos;s own choices where sources are silent.</p>
        <ul className="syntax">
          {SYNTAX.map((s) => (
            <li key={s.rule}>
              <SourceBadge tag={s.tag} />
              <div>
                <p>{s.rule}</p>
                {s.note ? <p className="fine">{s.note}</p> : null}
              </div>
            </li>
          ))}
        </ul>
        <h3>Not simulated</h3>
        <p>
          CHANGE and all record editing (typing CHANGE says &ldquo;Not simulated in this lab.&rdquo;); KEEP and SKIP with related tables; \ new line, BARCODE, a
          description lookup like CL?HL, and SQL functions inside math (CAST, LEFT); extended fields; Excel (an .xlsx file), Excel (Old) (the CSV export),
          Report, Labels, Letters, Letter Editor, Envelope and Show SQL (Aeries shows Show SQL to admin user types only); Db Defs; choosing a results page size.
        </p>
        <p>
          Tables other than {SIMULATED_TABLES.join(', ')}. Only {BASES.slice(0, -1).join(', ')} and {BASES[BASES.length - 1]} can be the first table. Naming one
          of these real tables says it is not simulated: {NOT_SIMULATED_TABLES.join(', ')}. The SOC and STF tables, the Gradebook tables and the other Aeries tables
          are not simulated either. Period attendance is not simulated, and neither is ABS on its own.
        </p>
        <p>
          Real Aeries fields that the lab does not have, from the Beginning Query examples and the Tier II tables (naming one says it is not simulated): {NOT_SIMULATED_FIELD_LIST}.
        </p>
      </section>

      <section className="card" aria-labelledby="ref-sources">
        <h2 id="ref-sources">Sources</h2>
        <ul className="sources">
          {SOURCES.map((s) => (
            <li key={s.name}>
              <SourceBadge tag={s.tag} />
              <div>
                {s.url ? (
                  <a href={s.url} target="_blank" rel="noreferrer">
                    {s.name}
                  </a>
                ) : (
                  <span>{s.name}</span>
                )}
                {s.note ? <span className="fine"> &mdash; {s.note}</span> : null}
              </div>
            </li>
          ))}
        </ul>
        <h3>Could not be read</h3>
        <ul>
          {NOT_READ.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
