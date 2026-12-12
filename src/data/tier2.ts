import type { AdsRec, AhsRec, AhsRow, AttRec, ConRec, CseRec, DspRec, FapRec, FlgRec, FofRec, LacRec, PgmsRec, Student, TstRec } from '../engine/types';
import { OTHER_SCHOOL, SUSPENSION } from '../engine/schema';

/** The school year every AHS row carries. */
export const AHS_YEAR = '2026-2027';

const TARDY = new Set(['T', 'K', 'L']);
const UNEXCUSED = new Set(['U', 'Q', 'R', 'A', 'B']);

const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

/** Incident dates this school year, from the first day (08/13/2026) to the lab's today. Invented. */
const YEAR_DATES = ['2026-08-13', '2026-08-27', '2026-09-10', '2026-09-24', '2026-10-08', '2026-10-22', '2026-11-05', '2026-11-19', '2026-12-03'];
const OFFENSES = ['01', '02', '03', '04', '05', '06'];
/** CHS dispositions that are not suspensions: Warning, Parent Conference, Counseled, Inactivity List, Saturday School, Released to Parent. */
const OTHER_DISPOSITIONS = ['WARN', 'PC', 'COU', 'INT', 'SS', 'RP'];

function addDays(isoDate: string, n: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/**
 * Discipline for one student: ADS incidents and their DSP dispositions. Everything is invented and chosen by student
 * number; the disposition codes are CHS's. This year's CHS incidents number 0, 1, 2, 4 or 5. A suspension incident has
 * a PC (Parent Conference) disposition and a SUS disposition, so counting DSP rows without IF DSP.DS = SUS counts the PC too. For a student
 * with a second suspension this year, that suspension was extended: it has two SUS dispositions, so counting SUS
 * dispositions counts the incident twice, and one row per incident needs BY STU.ID ADS.SQ. SuspTag is blank, as at
 * CHS. Some students also have an incident from last school year (at CHS, or at
 * another school for a ninth grader), and a few have one this year at another school before they came to CHS, so a
 * count for this year at CHS needs both IF ADS.DT >= 08/13/2026 and ADS.SCL = 80. Pure.
 */
function discipline(s: Student): { ads: AdsRec[]; dsp: DspRec[] } {
  const sn = s.sn;
  const n = sn % 25 === 12 ? 5 : sn % 17 === 9 ? 4 : sn % 10 === 4 ? 2 : sn % 10 === 1 || sn % 10 === 7 ? 1 : 0;
  type Inc = { dt: string; cd: string; scl: string; gr: number; susp: boolean; extended?: boolean; other: string };
  const incs: Inc[] = [];
  if (sn % 6 === 2) {
    // Last school year: at CHS for grades 10 to 12, at another school for a ninth grader.
    incs.push({ dt: '2026-04-15', cd: '01', scl: s.gr >= 10 ? s.sc : OTHER_SCHOOL, gr: s.gr - 1, susp: sn % 12 === 2, other: 'WARN' });
  }
  if (sn % 29 === 7) {
    // This year, at another school, before the student came to CHS.
    incs.push({ dt: '2026-08-20', cd: '02', scl: OTHER_SCHOOL, gr: s.gr, susp: true, other: 'PC' });
  }
  // The five-incident students start on the first day, so > 08/13/2026 instead of >= misses one.
  const i0 = n === 5 ? 0 : sn % (YEAR_DATES.length - n + 1);
  for (let k = 0; k < n; k++) {
    const suspended = (n >= 2 && k === 1) || (n >= 4 && k === 3) || (n === 1 && sn % 20 === 7);
    incs.push({
      dt: YEAR_DATES[i0 + k],
      cd: OFFENSES[(sn + k) % OFFENSES.length],
      scl: s.sc,
      gr: s.gr,
      susp: suspended,
      extended: n >= 4 && k === 3,
      other: OTHER_DISPOSITIONS[(sn + k) % OTHER_DISPOSITIONS.length],
    });
  }
  incs.sort((a, b) => (a.dt < b.dt ? -1 : a.dt > b.dt ? 1 : 0));
  const ads: AdsRec[] = [];
  const dsp: DspRec[] = [];
  incs.forEach((inc, i) => {
    const sq = i + 1;
    ads.push({ sc: s.sc, sn, sq, dt: inc.dt, cd: inc.cd, scl: inc.scl, gr: inc.gr });
    if (inc.susp) {
      const dy = 1 + ((sn + i) % 3);
      dsp.push({ sc: s.sc, sn, sq, sq1: 1, ds: 'PC', dy: 0, dd: inc.dt, ed: '', st: '' });
      dsp.push({ sc: s.sc, sn, sq, sq1: 2, ds: SUSPENSION, dy, dd: addDays(inc.dt, 1), ed: addDays(inc.dt, dy), st: '' });
      if (inc.extended) {
        // The suspension was extended by two more days, recorded as a second SUS disposition.
        dsp.push({ sc: s.sc, sn, sq, sq1: 3, ds: SUSPENSION, dy: 2, dd: addDays(inc.dt, dy + 1), ed: addDays(inc.dt, dy + 2), st: '' });
      }
    } else {
      dsp.push({ sc: s.sc, sn, sq, sq1: 1, ds: inc.other, dy: 0, dd: inc.dt, ed: '', st: '' });
    }
  });
  return { ads, dsp };
}

/**
 * Derives the Tier II tables from a student list and its attendance records, so every table agrees with the others.
 * Everything is invented and deterministic (chosen by student number). AHS days enrolled and present come from the
 * seeded history when a student has a row there; otherwise 76 days enrolled and the absences found in ATT.
 * CSE and FOF rows have a blank exit date while the record is active. A few students have an ended 504 plan before
 * their active one; each FAP accommodation carries the number of the plan it belongs to. ADS, DSP, LAC and PGMS (the
 * other Tier II tables) are described where they are built. Pure.
 */
export function buildTier2(students: Student[], att: AttRec[], history: AhsRec[] = []) {
  const histBy = new Map(history.map((h) => [`${h.sc}\u0001${h.sn}`, h]));
  const attBy = new Map<string, AttRec[]>();
  for (const a of att) attBy.set(`${a.sc}\u0001${a.sn}`, [...(attBy.get(`${a.sc}\u0001${a.sn}`) ?? []), a]);

  const ahs: AhsRow[] = [];
  const cse: CseRec[] = [];
  const fof: FofRec[] = [];
  const fap: FapRec[] = [];
  const con: ConRec[] = [];
  const tst: TstRec[] = [];
  const flg: FlgRec[] = [];
  const ads: AdsRec[] = [];
  const dsp: DspRec[] = [];
  const lac: LacRec[] = [];
  const pgms: PgmsRec[] = [];
  for (const s of students) {
    const d = discipline(s);
    ads.push(...d.ads);
    dsp.push(...d.dsp);

    // Language assessment (LAC): only students who were assessed, that is IFEP (2), EL (3) and RFEP (4) here. Long Term
    // English Learner is Y for an English learner with 6 or more years in US schools (a simplification of the state rule).
    if (s.lf === '2' || s.lf === '3' || s.lf === '4') {
      const yel = s.lf === '3' ? 2 + (s.sn % 9) : s.lf === '4' ? 3 + (s.sn % 4) : 0;
      lac.push({ sc: s.sc, sn: s.sn, lt: s.lf === '3' && yel >= 6 ? 'Y' : '', yel });
    }

    // Program status (PGMS): 504 Accommodation Plan (P1) is Y exactly for the students with an active 504 plan in FOF
    // below; Homeless Program (P6) is Y for a few others. A few records have both blank (programs that ended), so a Y/N
    // column needs IF PGMS.P6 = Y, not just a PGMS record.
    const p1 = s.sn % 11 === 3 ? 'Y' : '';
    const p6 = s.sn % 14 === 6 ? 'Y' : '';
    if (p1 || p6 || s.sn % 14 === 13) pgms.push({ sc: s.sc, sn: s.sn, p1, p6 });

    const key = `${s.sc}\u0001${s.sn}`;
    const mine = attBy.get(key) ?? [];
    const tardies = mine.filter((a) => TARDY.has(a.al)).length;
    const unexcused = mine.filter((a) => UNEXCUSED.has(a.al)).length;
    const absences = mine.filter((a) => !TARDY.has(a.al)).length;
    const h = histBy.get(key);
    const en = h?.en ?? 76;
    const pr = h?.pr ?? Math.max(0, en - absences);
    const ab = en - pr;
    const au = Math.min(ab, unexcused);
    ahs.push({ sc: s.sc, sn: s.sn, yr: AHS_YEAR, scl: s.sc, en, pr, ab, ae: ab - au, au, td: tardies, su: mine.filter((a) => a.al === 'S').length });

    // Contacts: one or two parents per student. Some have no email or no mobile phone. All values are invented.
    const slug = s.ln.toLowerCase().replace(/[^a-z]/g, '');
    const n2 = (s.sn % 1000).toString().padStart(4, '0');
    con.push({ sc: s.sc, sn: s.sn, cd: 'P', rl: s.sn % 3 === 0 ? 'F' : 'M', em: s.sn % 7 === 0 ? '' : `parent.${slug}${s.sn % 10}@practice.invalid`, cp: s.sn % 5 === 0 ? '' : `555-${n2}`, tl: s.sn % 4 === 0 ? '' : `555-${(Number(n2) + 1000).toString().slice(-4)}`, pc: 'Y', or: 1 });
    if (s.sn % 2 === 0) {
      con.push({ sc: s.sc, sn: s.sn, cd: 'P', rl: s.sn % 3 === 0 ? 'M' : 'G', em: s.sn % 3 === 1 ? '' : `guardian.${slug}${s.sn % 10}@practice.invalid`, cp: `555-${(Number(n2) + 2000).toString().slice(-4)}`, tl: '', pc: 'N', or: 2 });
    }
    // Test scores: every fifth student (sn % 5 = 1; not tied to STU.LF) gets a Summative ELPAC overall record (part 0, level 1 to 4) plus
    // a listening part (3) record. Everyone else gets a CAASPP overall record.
    if (s.sn % 5 === 1) {
      const pl = 1 + (s.sn % 4);
      tst.push({ sc: s.sc, sn: s.sn, id: 'ELPAC', pt: 0, pl, ss: 1400 + pl * 40 + (s.sn % 17), td: iso(2026, 4, 10) });
      tst.push({ sc: s.sc, sn: s.sn, id: 'ELPAC', pt: 3, pl: Math.max(1, Math.min(4, pl + (s.sn % 3) - 1)), ss: 1380 + pl * 40 + (s.sn % 13), td: iso(2026, 4, 10) });
    } else {
      tst.push({ sc: s.sc, sn: s.sn, id: 'CAASPP', pt: 0, pl: 1 + (s.sn % 4), ss: 2400 + (s.sn % 300), td: iso(2026, 5, 6) });
    }
    // Red flags. FLG.TC names the flagged table, and a student has at most one flag per table (FLG's key is PID and TC).
    // MED (medical alert) for about one student in eight; FEE (fees and fines) for another eighth; ATT (attendance) for
    // some of the MED students too, so a list of medical alerts needs IF FLG.TC = MED. No health details, only the flag.
    if (s.sn % 8 === 2) flg.push({ sc: s.sc, sn: s.sn, tc: 'MED', co: '' });
    if (s.sn % 8 === 2 && s.sn % 3 === 0) flg.push({ sc: s.sc, sn: s.sn, tc: 'ATT', co: '' });
    if (s.sn % 8 === 5) flg.push({ sc: s.sc, sn: s.sn, tc: 'FEE', co: '' });

    if (s.sn % 9 === 4 || s.sn % 17 === 6) {
      const exited = s.sn % 9 !== 4;
      cse.push({ sc: s.sc, sn: s.sn, di: [250, 280, 290, 310][s.sn % 4], ed: iso(2023, 9, 5 + (s.sn % 20)), xd: exited ? iso(2026, 6, 10) : '' });
    } else if (s.sn % 13 === 7) {
      // A record with no disability code (DI 0) and no exit date, so an active-IEP query needs CSE.DI > 0 as well as XD = NULL.
      cse.push({ sc: s.sc, sn: s.sn, di: 0, ed: iso(2025, 10, 1 + (s.sn % 20)), xd: '' });
    }
    if (s.sn % 11 === 3 || s.sn % 23 === 5) {
      const exited = s.sn % 11 !== 3;
      let plan = 1;
      // Some students with an active plan also have an earlier plan that ended, with its own accommodation. Each
      // accommodation belongs to one plan, so the earlier plan's copy of notes never shows up under the active plan.
      if (!exited && s.sn % 2 === 1) {
        fof.push({ sc: s.sc, sn: s.sn, plan, mt: 'I', sd: iso(2023, 9, 12), ed: iso(2024, 6, 7), md: iso(2023, 9, 12), rd: iso(2024, 9, 12) });
        fap.push({ sc: s.sc, sn: s.sn, plan, cd: '04', ac: 'Copy of class notes' });
        plan++;
      }
      const m = 9 + (s.sn % 3);
      const d = 1 + (s.sn % 27);
      fof.push({ sc: s.sc, sn: s.sn, plan, mt: ['A', 'I', 'R'][s.sn % 3], sd: iso(2025, m, d), ed: exited ? iso(2026, 5, 29) : '', md: iso(2025, m, d), rd: iso(2026, m, d) });
      fap.push({ sc: s.sc, sn: s.sn, plan, cd: '01', ac: 'Extended time on tests' });
      if (s.sn % 2 === 0) fap.push({ sc: s.sc, sn: s.sn, plan, cd: '02', ac: 'Seat near the teacher' });
      if (s.sn % 3 === 0) fap.push({ sc: s.sc, sn: s.sn, plan, cd: '03', ac: 'Short breaks during long tasks' });
    } else if (s.sn % 19 === 8) {
      // A plan still being written: no Effective Date, no Leave Date and no accommodations yet. It is not active, so an
      // active-plan query needs FOF.SD # NULL as well as FOF.ED = NULL.
      fof.push({ sc: s.sc, sn: s.sn, plan: 1, mt: 'I', sd: '', ed: '', md: iso(2026, 11, 2 + (s.sn % 20)), rd: '' });
    }
  }
  return { ahs, cse, fof, fap, con, tst, flg, ads, dsp, lac, pgms };
}
