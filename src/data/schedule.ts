import type { CrsRec, GradeRec, MstRec, SecRec, TchRec } from '../engine/types';
import { COURSE_LIST, TEACHER_LIST } from './courses';

/**
 * Derives the schedule tables from a set of grade records, so GRD, SEC and MST always agree.
 * Every distinct class (school, period, course, local section, teacher) becomes one master-schedule section with a
 * section number that is unique within its school, numbered in period, course, section order.
 * GRD.SE is rewritten to that number, as in Aeries where GRD.SE and MST.SE are the same section.
 * Pure and deterministic: the same grades always give the same schedule.
 */
export function buildSchedule(raw: GradeRec[]): { grades: GradeRec[]; sec: SecRec[]; mst: MstRec[] } {
  const keyOf = (g: GradeRec) => `${g.sc}\u0001${g.pd}\u0001${g.cn}\u0001${g.se}\u0001${g.tn}`;
  const uniq = new Map<string, GradeRec>();
  for (const g of raw) if (!uniq.has(keyOf(g))) uniq.set(keyOf(g), g);
  const classes = [...uniq.values()].sort(
    (a, b) => (a.sc < b.sc ? -1 : a.sc > b.sc ? 1 : 0) || a.pd - b.pd || (a.cn < b.cn ? -1 : a.cn > b.cn ? 1 : 0) || a.se - b.se || a.tn - b.tn,
  );
  const next = new Map<string, number>();
  const seOf = new Map<string, number>();
  const mst: MstRec[] = [];
  for (const g of classes) {
    const n = (next.get(g.sc) ?? 0) + 1;
    next.set(g.sc, n);
    seOf.set(keyOf(g), n);
    mst.push({ sc: g.sc, se: n, pd: g.pd, cn: g.cn, tn: g.tn, sm: termFor(g.cn), rm: roomFor(g.tn) });
  }
  const grades = raw.map((g) => ({ ...g, se: seOf.get(keyOf(g))! }));
  const sec: SecRec[] = grades.map((g) => ({ sc: g.sc, sn: g.sn, se: g.se, cn: g.cn }));
  return { grades, sec, mst };
}

/** Core academic courses run all year (Y). Electives, PE and athletics run one semester: fall (F) or spring (S), by course number. Invented. */
function termFor(cn: string): string {
  if (/^[1-4]/.test(cn)) return 'Y';
  return Math.floor(Number(cn) / 10) % 2 === 1 ? 'F' : 'S';
}

function roomFor(tn: number): string {
  return tn === 0 ? 'GYM' : String(100 + (tn % 10) * 10 + Math.floor(tn / 10));
}

export const CRS_RECS: CrsRec[] = COURSE_LIST.map((c) => ({ cn: c.cn, co: c.title }));

const FIRST: Record<number, string> = {
  21: 'Alice', 22: 'Bruno', 23: 'Celia', 24: 'Derek', 31: 'Elena', 32: 'Felix', 33: 'Greta', 34: 'Hugo', 41: 'Iris', 42: 'Jonas',
  51: 'Kara', 52: 'Leo', 53: 'Marta', 61: 'Nico', 62: 'Olivia', 71: 'Petra', 72: 'Quentin', 73: 'Rhea',
};

// Homeroom/advisory teachers. STU.CU points at these (and at some of the class teachers), so STU TCH has someone to find.
const HOMEROOM: { tn: number; name: string; first: string }[] = [
  { tn: 5, name: 'Ms. Eaton', first: 'Dana' },
  { tn: 7, name: 'Mr. Frost', first: 'Gil' },
  { tn: 11, name: 'Ms. Ames', first: 'Ruth' },
  { tn: 12, name: 'Mr. Boyd', first: 'Sam' },
  { tn: 13, name: 'Ms. Cole', first: 'Tess' },
  { tn: 14, name: 'Mr. Drake', first: 'Vic' },
];

function teacher(sc: string, tn: number, name: string, first: string): TchRec {
  const tln = tn === 0 ? 'Staff' : name.replace(/^M[rs]\.\s*/, '');
  return {
    sc,
    tn,
    te: name,
    tf: first,
    tln,
    em: `${tln.toLowerCase().replace(/[^a-z]/g, '')}@practice.invalid`,
    id: 9000 + tn,
    rm: roomFor(tn),
  };
}

/** Every teacher at school 80, in teacher-number order. In Aeries school code plus teacher number identifies a teacher. */
export const TCH_RECS: TchRec[] = [
  ...[...HOMEROOM.map((h) => ({ tn: h.tn, name: h.name })), ...TEACHER_LIST]
    .sort((a, b) => a.tn - b.tn)
    .map((t) => teacher('80', t.tn, t.name, t.tn === 0 ? 'Placeholder' : (FIRST[t.tn] ?? HOMEROOM.find((h) => h.tn === t.tn)?.first ?? 'Teacher'))),
];
