import { describe, expect, it } from 'vitest';
import { STUDENTS } from '../src/data/students';
import { CHECK_STUDENTS } from '../src/data/checkStudents';
import { LAB_TODAY } from '../src/data/helpers';
import { GRADES } from '../src/data/grades';
import { ATTENDANCE } from '../src/data/attendance';
import { CHECK_ATT, CHECK_GRADES } from '../src/data/checkBundle';
import { ABS_CODES } from '../src/engine/schema';

// Structural checks written with plain array code, not the query engine.
describe('bundled practice data', () => {
  it('has about 80 students with unique school + student number keys', () => {
    expect(STUDENTS).toHaveLength(80);
    const keys = new Set(STUDENTS.map((s) => `${s.sc}-${s.sn}`));
    expect(keys.size).toBe(80);
    const ids = new Set(STUDENTS.map((s) => s.id));
    expect(ids.size).toBe(80);
  });

  it('has two schools whose student numbers overlap', () => {
    const schools = new Set(STUDENTS.map((s) => s.sc));
    expect([...schools].sort()).toEqual(['100', '200']);
    const a = new Set(STUDENTS.filter((s) => s.sc === '100').map((s) => s.sn));
    const overlap = STUDENTS.filter((s) => s.sc === '200' && a.has(s.sn));
    expect(overlap.length).toBeGreaterThan(0);
  });

  it('has grades 9 to 12 only, 20 students each', () => {
    for (const g of [9, 10, 11, 12]) expect(STUDENTS.filter((s) => s.gr === g)).toHaveLength(20);
    expect(STUDENTS.every((s) => s.gr >= 9 && s.gr <= 12)).toBe(true);
  });

  it('has inactive records tagged I, and everyone else blank', () => {
    const inactive = STUDENTS.filter((s) => s.tg === 'I');
    expect(inactive.length).toBeGreaterThanOrEqual(5);
    expect(STUDENTS.every((s) => s.tg === '' || s.tg === 'I')).toBe(true);
  });

  it('has students with no counselor, SON last names, and matching and non-matching guardians', () => {
    expect(STUDENTS.filter((s) => s.cu === 0).length).toBeGreaterThanOrEqual(5);
    expect(STUDENTS.filter((s) => s.ln.toLowerCase().includes('son')).length).toBeGreaterThanOrEqual(10);
    expect(STUDENTS.filter((s) => s.pg.toLowerCase().includes(s.ln.toLowerCase())).length).toBeGreaterThanOrEqual(30);
    expect(STUDENTS.filter((s) => !s.pg.toLowerCase().includes(s.ln.toLowerCase())).length).toBeGreaterThanOrEqual(10);
  });

  it('has common last names that repeat', () => {
    const counts = new Map<string, number>();
    for (const s of STUDENTS) counts.set(s.ln, (counts.get(s.ln) ?? 0) + 1);
    expect(Math.max(...counts.values())).toBeGreaterThanOrEqual(4);
  });

  it('has birthdates that fit the grade level on the fixed today', () => {
    for (const s of STUDENTS) {
      expect(s.bd).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      const lo = `${2011 - (s.gr - 9)}-09-02`;
      const hi = `${2012 - (s.gr - 9)}-09-01`;
      expect(s.bd >= lo && s.bd <= hi, `${s.ln} grade ${s.gr} born ${s.bd}`).toBe(true);
    }
  });

  it('has birthdays the day before, on and after the fixed today in every grade, on active students', () => {
    expect(LAB_TODAY).toBe('2026-12-05');
    for (const g of [9, 10, 11, 12]) {
      const edge = STUDENTS.filter((s) => s.gr === g && s.tg === '' && ['-12-04', '-12-05', '-12-06'].some((d) => s.bd.endsWith(d)));
      expect(edge.length, `grade ${g}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('contains no addresses, phone numbers or real-looking identifiers', () => {
    expect(STUDENTS.every((s) => s.id >= 700000)).toBe(true);
    expect(Object.keys(STUDENTS[0]).sort()).toEqual(['bd', 'cns', 'cu', 'fn', 'gn', 'gr', 'id', 'lf', 'ln', 'mn', 'pg', 'sc', 'sem', 'sn', 'sx', 'tg']);
  });
});

describe('check data (second fixture)', () => {
  it('differs from the practice data and has its own unique IDs', () => {
    const practiceIds = new Set(STUDENTS.map((s) => s.id));
    expect(CHECK_STUDENTS.every((s) => !practiceIds.has(s.id))).toBe(true);
  });
});

describe('Phase 2 practice data: grades', () => {
  const keys = new Set(STUDENTS.map((s) => `${s.sc}-${s.sn}`));
  it('every grade record belongs to a student, and uses the school + student number key', () => {
    expect(GRADES.length).toBeGreaterThan(300);
    expect(GRADES.every((g) => keys.has(`${g.sc}-${g.sn}`))).toBe(true);
  });
  it('follows the schedule shape: periods 1 to 7, and period 8 only for after-school athletics', () => {
    expect(GRADES.every((g) => g.pd >= 1 && g.pd <= 8)).toBe(true);
    const p8 = GRADES.filter((g) => g.pd === 8);
    expect(p8.length).toBeGreaterThan(0);
    expect(p8.every((g) => g.cn === '9010' && g.tn === 0)).toBe(true);
    expect(GRADES.filter((g) => g.cn === '9010').every((g) => g.pd === 8)).toBe(true);
    expect(GRADES.every((g) => g.se >= 1)).toBe(true);
  });
  it('no student has two classes in one period', () => {
    const seen = new Set<string>();
    for (const g of GRADES) {
      const k = `${g.sc}-${g.sn}-${g.pd}`;
      expect(seen.has(k), k).toBe(false);
      seen.add(k);
    }
  });
  it('marks come from the seeded set, with F, D, I, A and A- all present', () => {
    const ok = new Set(['A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D', 'F', 'I']);
    expect(GRADES.every((g) => ok.has(g.m1) && ok.has(g.m2))).toBe(true);
    const m1 = new Set(GRADES.map((g) => g.m1));
    for (const m of ['A', 'A-', 'D', 'F', 'I']) expect(m1.has(m), m).toBe(true);
  });
  it('has a student with exactly two F marks in marking period 1, so the grid shows two rows for one student', () => {
    const fs = new Map<string, number>();
    for (const g of GRADES) if (g.m1 === 'F') fs.set(`${g.sc}-${g.sn}`, (fs.get(`${g.sc}-${g.sn}`) ?? 0) + 1);
    expect([...fs.values()].some((n) => n === 2)).toBe(true);
    expect(fs.size).toBeGreaterThan(5);
  });
  it('has students with overlapping student numbers at both schools who each have grade records', () => {
    const s200 = STUDENTS.filter((s) => s.sc === '200');
    const shared = s200.filter((s) => STUDENTS.some((t) => t.sc === '100' && t.sn === s.sn));
    expect(shared.length).toBeGreaterThan(0);
    expect(shared.every((s) => GRADES.some((g) => g.sc === '200' && g.sn === s.sn))).toBe(true);
  });
});

describe('Phase 2 practice data: attendance', () => {
  const keys = new Set(STUDENTS.map((s) => `${s.sc}-${s.sn}`));
  const codes = new Set(ABS_CODES.map((c) => c.code));
  it('every record belongs to a student and uses only codes from the ABS list', () => {
    expect(ATTENDANCE.length).toBeGreaterThan(150);
    expect(ATTENDANCE.every((a) => keys.has(`${a.sc}-${a.sn}`) && codes.has(a.al))).toBe(true);
  });
  it('has no period-attendance codes and no weekend dates', () => {
    expect(ATTENDANCE.every((a) => !/^A\d$/.test(a.al))).toBe(true);
    for (const a of ATTENDANCE) {
      const wd = new Date(a.dt + 'T00:00:00Z').getUTCDay();
      expect(wd !== 0 && wd !== 6, a.dt).toBe(true);
    }
  });
  it('has at most one record per student per date', () => {
    const seen = new Set<string>();
    for (const a of ATTENDANCE) {
      const k = `${a.sc}-${a.sn}-${a.dt}`;
      expect(seen.has(k), k).toBe(false);
      seen.add(k);
    }
  });
  it('has several U records on 11/16/2026 and U records just before and after for range tests', () => {
    expect(ATTENDANCE.filter((a) => a.dt === '2026-11-16' && a.al === 'U').length).toBeGreaterThanOrEqual(5);
    expect(ATTENDANCE.some((a) => a.dt === '2026-11-16' && a.al !== 'U')).toBe(true);
    expect(ATTENDANCE.some((a) => a.dt === '2026-11-13' && a.al === 'U')).toBe(true);
    expect(ATTENDANCE.some((a) => a.dt === '2026-11-17' && a.al === 'U')).toBe(true);
  });
  it('the check data has records for both schools that share student number 1', () => {
    expect(CHECK_GRADES.some((g) => g.sc === '100' && g.sn === 1)).toBe(true);
    expect(CHECK_GRADES.some((g) => g.sc === '200' && g.sn === 1)).toBe(true);
    expect(CHECK_ATT.every((a) => codes.has(a.al))).toBe(true);
  });
});
