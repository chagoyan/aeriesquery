import type { AhsRec, AttRec, GradeRec, Student } from '../engine/types';

/** Compact constructor for fictional students. GN equals SX for every fictional student. */
export function stu(
  sc: string,
  sn: number,
  id: number,
  ln: string,
  fn: string,
  mn: string,
  sx: string,
  gr: number,
  bd: string,
  pg: string,
  cu: number,
  tg = '',
): Student {
  // Tier II extras are invented from the other values: a school email, a counselor Staff ID by grade band, and a fluency code.
  const sem = `${fn}.${ln}`.toLowerCase().replace(/[^a-z.]/g, '') + '@practice.invalid';
  const cns = sc === '200' ? 9201 : gr <= 10 ? 9101 : 9102;
  const lf = ['L', 'R', 'I', 'E', 'E', 'E', 'E'][sn % 7];
  return { sc, sn, id, ln, fn, mn, sx, gn: sx, gr, bd, pg, cu, sem, cns, lf, tg };
}

/** The lab's fixed "today": every date function is identical on every reload. */
export const LAB_TODAY = '2026-12-05';

export function grd(sc: string, sn: number, pd: number, cn: string, se: number, tn: number, m1: string, m2: string): GradeRec {
  return { sc, sn, pd, cn, se, tn, m1, m2 };
}

export function attRec(sc: string, sn: number, dt: string, al: string): AttRec {
  return { sc, sn, dt, al };
}

export function ahs(sc: string, sn: number, en: number, pr: number): AhsRec {
  return { sc, sn, en, pr };
}
