// Author-time generator for src/data/students.ts, grades.ts, attendance.ts, history.ts and courses.ts.
// Phase 6 (12/11/2026) adds the 2nd Prg marks (M3), clears spring classes' marks and uses the real mark list; it draws
// from its own seeded generator after everything else, so the earlier data stays the same.
// Run once with `node scripts/gen-data.mjs`. The output is committed as static data,
// so the app never generates anything at load time and every reload is identical.
// All names, IDs and birthdates are fictional.
import { writeFileSync } from 'node:fs';

function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261205);
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const chance = (p) => rnd() < p;

const MALE = ['Aiden', 'Brandon', 'Carlos', 'Diego', 'Ethan', 'Felix', 'Gabriel', 'Hector', 'Isaac', 'Jaden', 'Kevin', 'Liam', 'Mateo', 'Noah', 'Oscar', 'Pablo', 'Quinn', 'Ryan', 'Sergio', 'Tyler', 'Victor', 'Wesley', 'Xavier', 'Zane'];
const FEMALE = ['Alma', 'Bella', 'Camila', 'Daisy', 'Elena', 'Faith', 'Grace', 'Hailey', 'Isabel', 'Jasmine', 'Kayla', 'Lucia', 'Maya', 'Nora', 'Olivia', 'Paige', 'Rosa', 'Sofia', 'Tessa', 'Uma', 'Vera', 'Willa', 'Ximena', 'Yara'];
const MIDDLE = ['Alexander', 'Marie', 'James', 'Rose', 'Lee', 'Ann', 'Paul', 'Jean', 'Cole', 'Faye', 'Ray', 'Jo', 'Dean', 'Joy'];
const LAST = [
  'Garcia', 'Martinez', 'Hernandez', 'Lopez', 'Smith', 'Johnson', 'Williams', 'Brown', 'Davis', 'Miller', 'Wilson', 'Anderson',
  'Thompson', 'Jackson', 'Robinson', 'Nelson', 'Peterson', 'Carson', 'Davidson', 'Jorgenson', 'Olson', 'Mason', 'Harrison', 'Dawson',
  'Rivera', 'Flores', 'Torres', 'Ramirez', 'Castillo', 'Mendoza', 'Vargas', 'Ortiz', 'Reyes', 'Gutierrez', 'Morales', 'Cruz',
];
const GUARDIAN_FIRST = ['Ana', 'Ben', 'Carla', 'Dan', 'Eva', 'Frank', 'Gina', 'Hugo', 'Ines', 'Joel', 'Karen', 'Luis', 'Marta', 'Nick', 'Olga', 'Pedro', 'Rita', 'Sam', 'Tina', 'Vince'];

const pad = (n) => String(n).padStart(2, '0');
const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;

// A typical birthdate for a grade: school-year cutoff of September 1.
// Grade 9 is born 2011-09-02 to 2012-09-01, and each grade is one year earlier.
function birthdateFor(grade) {
  const startYear = 2011 - (grade - 9);
  const start = Date.UTC(startYear, 8, 2);
  const end = Date.UTC(startYear + 1, 8, 1);
  const t = start + Math.floor(rnd() * (end - start + 1));
  const dt = new Date(t);
  return iso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

// Fixed "today" is 2026-12-05. These birthdays fall the day before, on, and the day after,
// so the .YEARS function has hand-checkable edge cases in every grade.
const EDGE_BIRTHDAYS = {
  12: ['2008-12-04', '2008-12-05', '2008-12-06'],
  11: ['2009-12-04', '2009-12-05', '2009-12-06'],
  10: ['2010-12-04', '2010-12-05', '2010-12-06'],
  9: ['2011-12-04', '2011-12-05', '2011-12-06'],
};

const students = [];
const usedNames = new Set();

function makeStudent(sc, sn, id, grade, edgeIndex, main) {
  let sx, fn, ln;
  do {
    sx = chance(0.5) ? 'M' : 'F';
    fn = pick(sx === 'M' ? MALE : FEMALE);
    ln = pick(LAST);
  } while (usedNames.has(`${ln}|${fn}`));
  usedNames.add(`${ln}|${fn}`);
  const mn = chance(0.35) ? '' : chance(0.5) ? pick(MIDDLE) : pick(MIDDLE).slice(0, 1);
  const bd = edgeIndex !== undefined ? EDGE_BIRTHDAYS[grade][edgeIndex] : birthdateFor(grade);
  // About 70% of guardians share the student's last name.
  let guardianLast = ln;
  if (!chance(0.7)) {
    do {
      guardianLast = pick(LAST);
    } while (guardianLast === ln);
  } else if (chance(0.12)) {
    guardianLast = `${ln}-${pick(LAST)}`;
  }
  const pg = `${pick(GUARDIAN_FIRST)} ${guardianLast}`;
  // pick() draws once either way, so the extra students' CU stays on the same random sequence.
  const cu = chance(0.12) ? 0 : main ? pick([11, 12, 13, 14]) : pick([11, 12]);
  return { sc, sn, id, ln, fn, mn, sx, gr: grade, bd, pg, cu, tg: '', main };
}

// One school, 80 (Coalinga High School): 20 students per grade. The first 18 in each grade are numbered
// 1001 to 1072 and hold the edge birthdays and the forced cases; the other 2 per grade are numbered 1073 to 1080.
// (Until 12/11/2026 those 8 were a second school; keeping them as a separate group keeps the seeded data unchanged.)
const SC = '80';
for (const grade of [9, 10, 11, 12]) {
  for (let k = 0; k < 18; k++) students.push({ grade, main: true, k });
  for (let k = 0; k < 2; k++) students.push({ grade, main: false, k });
}
const out = [];
let snMain = 1000;
let snExtra = 1072;
const edgeUsed = { 9: 0, 10: 0, 11: 0, 12: 0 };
for (const g of [9, 10, 11, 12]) {
  const group = students.filter((s) => s.grade === g);
  for (const s of group) {
    let edge;
    if (s.main && edgeUsed[g] < 3) edge = edgeUsed[g]++;
    const sn = s.main ? ++snMain : ++snExtra;
    out.push(makeStudent(SC, sn, 700000 + sn, g, edge, s.main));
  }
}

// Inactive records: up to 8 of 80 (7 in the committed data: an edge-birthday pick stays active), spread across grades.
const inactiveIdx = new Set();
while (inactiveIdx.size < 8) inactiveIdx.add(Math.floor(rnd() * out.length));
for (const i of inactiveIdx) {
  // Keep the edge-birthday students active so the date exercises use active rows.
  const s = out[i];
  if (['2008-12-04', '2008-12-05', '2008-12-06'].includes(s.bd)) continue;
  s.tg = 'I';
}

out.sort((a, b) => a.sn - b.sn);

const lines = out.map(
  (s) =>
    `  stu(${JSON.stringify(s.sc)}, ${s.sn}, ${s.id}, ${JSON.stringify(s.ln)}, ${JSON.stringify(s.fn)}, ${JSON.stringify(s.mn)}, ${JSON.stringify(s.sx)}, ${s.gr}, ${JSON.stringify(s.bd)}, ${JSON.stringify(s.pg)}, ${s.cu}${s.tg ? ', ' + JSON.stringify(s.tg) : ''}),`,
);
const file = `// GENERATED by scripts/gen-data.mjs. Fictional students only: invented names, IDs and birthdates.
// Static data: identical on every load. Do not edit by hand; re-run the generator instead.
import type { Dataset } from '../engine/types';
import { stu } from './helpers';

//  school, student#, id, last, first, middle, sex, grade, birthdate, guardian, tchr num, tag ('I' = inactive)
export const STUDENTS: Dataset = [
${lines.join('\n')}
];
`;
writeFileSync(new URL('../src/data/students.ts', import.meta.url), file);
console.log(`wrote ${out.length} students (${out.filter((s) => s.tg).length} inactive)`);

// ---------------------------------------------------------------------------
// Phase 2: grade records, attendance records and the invented course catalog.
// Uses the same seeded generator, after the students, so students.ts never changes.
// ---------------------------------------------------------------------------
const COURSES = [
  ['1110', 'English 9', [9], 21], ['1120', 'English 10', [10], 22], ['1130', 'English 11', [11], 23], ['1140', 'English 12', [12], 24],
  ['2210', 'Algebra 1', [9, 10], 31], ['2220', 'Geometry', [9, 10, 11], 32], ['2230', 'Algebra 2', [10, 11, 12], 33], ['2240', 'Pre-Calculus', [11, 12], 34],
  ['3310', 'Biology', [9, 10], 41], ['3320', 'Chemistry', [10, 11, 12], 42],
  ['4410', 'World History', [9, 10], 51], ['4420', 'US History', [11], 52], ['4430', 'Government', [12], 53],
  ['5510', 'Physical Education', [9, 10, 11, 12], 61], ['5520', 'Spanish 1', [9, 10, 11, 12], 62], ['6610', 'Art 1', [9, 10, 11, 12], 71],
  ['6620', 'Intro Computer Science', [9, 10, 11, 12], 72], ['6630', 'Web Page Design', [9, 10, 11, 12], 73],
];
const ATHLETICS = ['9010', 'Athletics (after school)', 0];
const TEACHERS = [
  [0, 'Staff (placeholder)'], [21, 'Ms. Alder'], [22, 'Mr. Birch'], [23, 'Ms. Cedar'], [24, 'Mr. Dunn'], [31, 'Ms. Elm'], [32, 'Mr. Fisk'],
  [33, 'Ms. Grove'], [34, 'Mr. Hale'], [41, 'Ms. Ivey'], [42, 'Mr. Jarvis'], [51, 'Ms. Kerr'], [52, 'Mr. Lund'], [53, 'Ms. Marsh'],
  [61, 'Mr. Nash'], [62, 'Ms. Ortega-Vale'], [71, 'Ms. Pike'], [72, 'Mr. Quill'], [73, 'Ms. Rowan'],
];
// IP (in progress) is the real code; until 12/11/2026 the lab used I. Same weights, so the same draws.
const MARKS = [['A', 17], ['A-', 14], ['B+', 14], ['B', 14], ['B-', 8], ['C+', 7], ['C', 7], ['C-', 3], ['D', 6], ['F', 6], ['IP', 4]];
const markTotal = MARKS.reduce((n, m) => n + m[1], 0);
function pickMark() {
  let r = rnd() * markTotal;
  for (const [m, w] of MARKS) {
    if ((r -= w) < 0) return m;
  }
  return 'B';
}
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const subjectOf = (cn) => cn[0];
const grades = [];
// The student who gets two F marks in marking period 1: first active grade 11 student numbered 1001 to 1072.
const twoF = out.find((s) => s.main && s.gr === 11 && s.tg === '');
for (const s of out) {
  const eligible = COURSES.filter((c) => c[2].includes(s.gr));
  // English, math, science, history, plus two electives.
  const pickSubj = (d) => {
    const opts = eligible.filter((c) => subjectOf(c[0]) === d);
    return opts.length ? pick(opts) : undefined;
  };
  const chosen = [pickSubj('1'), pickSubj('2'), pickSubj('3'), pickSubj('4')].filter(Boolean);
  const electives = shuffle(eligible.filter((c) => ['5', '6'].includes(subjectOf(c[0])))).slice(0, 2);
  const sched = [...chosen, ...electives];
  const periods = shuffle([1, 2, 3, 4, 5, 6, 7]).slice(0, sched.length).sort((a, b) => a - b);
  const mine = sched.map((c, i) => ({ sc: s.sc, sn: s.sn, pd: periods[i], cn: c[0], se: 1 + Math.floor(rnd() * 2), tn: c[3], m1: pickMark(), m2: pickMark() }));
  if (rnd() < 0.15) mine.push({ sc: s.sc, sn: s.sn, pd: 8, cn: ATHLETICS[0], se: 1, tn: ATHLETICS[2], m1: pickMark(), m2: pickMark() });
  if (twoF && s === twoF) {
    // Exactly two F marks in marking period 1, in two different classes.
    mine.forEach((g, i) => {
      g.m1 = i === 1 || i === 3 ? 'F' : g.m1 === 'F' ? 'C' : g.m1;
    });
  }
  grades.push(...mine);
}

// Attendance: records exist only for days with a code. School days run Aug 12 to Dec 4, 2026.
const HOLIDAYS = new Set(['2026-09-07', '2026-11-11', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27']);
const schoolDays = [];
for (let t = Date.UTC(2026, 7, 12); t <= Date.UTC(2026, 11, 4); t += 86400000) {
  const d = new Date(t);
  const wd = d.getUTCDay();
  const ds = iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  if (wd !== 0 && wd !== 6 && !HOLIDAYS.has(ds)) schoolDays.push(ds);
}
const CODES = [['U', 20], ['X', 14], ['I', 14], ['T', 14], ['D', 8], ['A', 8], ['K', 5], ['L', 3], ['R', 3], ['H', 3], ['G', 2], ['V', 3], ['O', 2], ['S', 1], ['Q', 2]];
const codeTotal = CODES.reduce((n, c) => n + c[1], 0);
function pickCode() {
  let r = rnd() * codeTotal;
  for (const [c, w] of CODES) {
    if ((r -= w) < 0) return c;
  }
  return 'U';
}
const FOCUS = '2026-11-16';
const att = [];
const activeOut = out.filter((s) => s.tg === '');
const focusU = activeOut.filter((_, i) => i % 11 === 3).slice(0, 6); // six active students: U on the focus date
const focusOther = activeOut.filter((_, i) => i % 13 === 5).slice(0, 3); // three more: other codes that day
for (const s of out) {
  const n = 1 + Math.floor(rnd() * 8);
  const days = new Set();
  while (days.size < n) days.add(pick(schoolDays));
  const mine = [...days].filter((d) => d !== FOCUS).map((d) => ({ sc: s.sc, sn: s.sn, dt: d, al: pickCode() }));
  if (focusU.includes(s)) mine.push({ sc: s.sc, sn: s.sn, dt: FOCUS, al: 'U' });
  else if (focusOther.includes(s)) mine.push({ sc: s.sc, sn: s.sn, dt: FOCUS, al: pick(['I', 'X', 'T']) });
  att.push(...mine);
}
// Neighbouring dates for range tests: the first focus student also has U on the days before and after.
const nb = focusU[0];
for (const dt of ['2026-11-13', '2026-11-17']) {
  if (!att.some((a) => a.sc === nb.sc && a.sn === nb.sn && a.dt === dt)) att.push({ sc: nb.sc, sn: nb.sn, dt, al: 'U' });
}
att.sort((a, b) => a.sn - b.sn || (a.dt < b.dt ? -1 : 1));

// Phase 4: seeded attendance-history figures (days present and days enrolled over the reporting window),
// plus six forced students so every required capstone case exists in the practice data.
const W = schoolDays.length;
let justBelow = 0;
while ((justBelow + 1) * 10 < 9 * W) justBelow++; // largest present count still under 90%
const atNinety = justBelow + 1; // smallest present count at or above 90%
const FORCED = [
  { f: 2, en: 70, pr: 63 }, // exactly 90.0%
  { f: 2, en: W, pr: justBelow }, // just under 90%
  { f: 3, en: W, pr: atNinety }, // at or above 90%, three Fs
  { f: 1, en: W, pr: W }, // one F, perfect attendance
  { f: 2, en: W, pr: Math.round(W * 0.78) }, // two Fs, low attendance
  { f: 2, en: 0, pr: 0 }, // zero days enrolled, two Fs
];
const forcedStudents = activeOut.filter((s) => s !== twoF && s.main).filter((_, i) => i % 6 === 1).slice(0, FORCED.length);
const hist = new Map();
FORCED.forEach((c, i) => {
  const s = forcedStudents[i];
  grades.filter((g) => g.sc === s.sc && g.sn === s.sn).forEach((g, j) => {
    g.m1 = j < c.f ? 'F' : g.m1 === 'F' ? 'C' : g.m1;
  });
  hist.set(`${s.sc}-${s.sn}`, { en: c.en, pr: c.pr });
});
for (const s of out) {
  if (hist.has(`${s.sc}-${s.sn}`)) continue;
  const late = chance(0.1);
  const en = late ? 20 + Math.floor(rnd() * (W - 20)) : W;
  const absent = Math.round(en * rnd() ** 2 * 0.22);
  hist.set(`${s.sc}-${s.sn}`, { en, pr: en - absent });
}
writeFileSync(
  new URL('../src/data/history.ts', import.meta.url),
  `// GENERATED by scripts/gen-data.mjs. Seeded attendance-history figures (Simulator-assumed): days enrolled and days present
// over the reporting window, modeled on AHS.EN and AHS.PR. They are seeded, not derived from the ATT records.
import type { AhsRec } from '../engine/types';
import { ahs } from './helpers';

export const HISTORY_WINDOW = { start: '2026-08-12', end: '2026-12-04', schoolDays: ${W} };

//  school, student#, days enrolled, days present
export const HISTORY: AhsRec[] = [
${out.map((s) => `  ahs(${JSON.stringify(s.sc)}, ${s.sn}, ${hist.get(`${s.sc}-${s.sn}`).en}, ${hist.get(`${s.sc}-${s.sn}`).pr}),`).join('\n')}
];
`,
);
console.log('forced capstone students:', forcedStudents.map((s, i) => `${s.ln} ${s.sc}-${s.sn} F${FORCED[i].f} ${FORCED[i].pr}/${FORCED[i].en}`).join('; '));

// ---------------------------------------------------------------------------
// Phase 6 (12/11/2026): grading periods and the real mark list. Grading period n stores its mark in GRD field Mn, and on
// the lab's today (12/05/2026) 1st Prg (M1), 1st Qtr (M2) and 2nd Prg (M3) have posted.
// - A spring class (MST.SM = S, decided by course number as in src/data/schedule.ts) has no marks until 3rd Prg (M6),
//   so its M1 and M2 are cleared and its M3 stays blank (the user's Aeries, 12/11/2026).
// - M3 uses the whole mark list from the user's Aeries, with A+, D+, D-, F- and IP.
// - Forced cases for the Tier II exercises: one student whose only failing M3 mark is F- (so = F misses it), and one
//   with four failing M3 marks (F and F-).
// A second seeded generator, so nothing generated above changes.
// ---------------------------------------------------------------------------
const rnd3 = mulberry32(20261211);
const termOf = (cn) => (/^[1-4]/.test(cn) ? 'Y' : Math.floor(Number(cn) / 10) % 2 === 1 ? 'F' : 'S');
const MARKS3 = [['A+', 3], ['A', 14], ['A-', 12], ['B+', 12], ['B', 13], ['B-', 8], ['C+', 7], ['C', 7], ['C-', 4], ['D+', 3], ['D', 5], ['D-', 2], ['F', 5], ['F-', 2], ['IP', 2]];
const mark3Total = MARKS3.reduce((n, m) => n + m[1], 0);
function pickMark3() {
  let r = rnd3() * mark3Total;
  for (const [m, w] of MARKS3) {
    if ((r -= w) < 0) return m;
  }
  return 'B';
}
const failing = (m) => m === 'F' || m === 'F-';
for (const g of grades) {
  if (termOf(g.cn) === 'S') {
    g.m1 = '';
    g.m2 = '';
    g.m3 = '';
  } else g.m3 = pickMark3();
}
const taken = new Set([twoF, ...forcedStudents]);
const fMinus = activeOut.find((s) => s.main && s.gr === 10 && !taken.has(s));
const fourF = activeOut.find((s) => s.main && s.gr === 12 && !taken.has(s));
const classesOf = (s) => grades.filter((g) => g.sc === s.sc && g.sn === s.sn && termOf(g.cn) !== 'S');
classesOf(fMinus).forEach((g, j) => {
  g.m3 = j === 0 ? 'F-' : failing(g.m3) ? 'C' : g.m3;
});
classesOf(fourF).forEach((g, j) => {
  g.m3 = j < 4 ? ['F', 'F-', 'F', 'F'][j] : failing(g.m3) ? 'C' : g.m3;
});
console.log(`M3: F- student ${fMinus.ln} ${fMinus.sc}-${fMinus.sn}; four-F student ${fourF.ln} ${fourF.sc}-${fourF.sn}`);

writeFileSync(
  new URL('../src/data/grades.ts', import.meta.url),
  `// GENERATED by scripts/gen-data.mjs. Fictional grade records: invented course numbers, sections and teacher numbers.
import type { GradeRec } from '../engine/types';
import { grd } from './helpers';

//  school, student#, period, course#, section, teacher#, M1 (1st Prg), M2 (1st Qtr), M3 (2nd Prg). M4 to M10 have not posted.
export const GRADES: GradeRec[] = [
${grades.map((g) => `  grd(${JSON.stringify(g.sc)}, ${g.sn}, ${g.pd}, ${JSON.stringify(g.cn)}, ${g.se}, ${g.tn}, ${JSON.stringify(g.m1)}, ${JSON.stringify(g.m2)}, ${JSON.stringify(g.m3)}),`).join('\n')}
];
`,
);
writeFileSync(
  new URL('../src/data/attendance.ts', import.meta.url),
  `// GENERATED by scripts/gen-data.mjs. Fictional attendance records: only codes from the ABS list.
import type { AttRec } from '../engine/types';
import { attRec } from './helpers';

//  school, student#, date, all-day code
export const ATTENDANCE: AttRec[] = [
${att.map((a) => `  attRec(${JSON.stringify(a.sc)}, ${a.sn}, ${JSON.stringify(a.dt)}, ${JSON.stringify(a.al)}),`).join('\n')}
];
`,
);
writeFileSync(
  new URL('../src/data/courses.ts', import.meta.url),
  `// GENERATED by scripts/gen-data.mjs. Invented course catalog and teachers, shown in the Reference tab.
export const COURSE_LIST: { cn: string; title: string; tn: number; grades: string }[] = [
${[...COURSES, [ATHLETICS[0], ATHLETICS[1], [9, 10, 11, 12], ATHLETICS[2]]].map((c) => `  { cn: ${JSON.stringify(c[0])}, title: ${JSON.stringify(c[1])}, tn: ${c[3]}, grades: ${JSON.stringify(c[2].join(', '))} },`).join('\n')}
];
export const TEACHER_LIST: { tn: number; name: string }[] = [
${TEACHERS.map((t) => `  { tn: ${t[0]}, name: ${JSON.stringify(t[1])} },`).join('\n')}
];
`,
);
console.log(`wrote ${grades.length} grade records, ${att.length} attendance records; two-F student: ${twoF.ln} (${twoF.sc}-${twoF.sn})`);
