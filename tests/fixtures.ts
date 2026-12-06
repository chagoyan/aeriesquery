// Hand-written test fixtures. Every expected value below was worked out by hand from
// the rows in FIX_A and FIX_B. The engine under test never produces its own expected values.

import { stu } from '../src/data/helpers';
import { attRec, grd } from '../src/data/helpers';
import { CHECK } from '../src/data/bundles';
import type { AttRec, Bundle, Dataset, GradeRec } from '../src/engine/types';
export { CHECK_STUDENTS as FIX_B } from '../src/data/checkStudents';

/** The fixed "today" used by date-function tests. */
export const TODAY = '2026-12-05';

//  sc   sn  id     last        first   mid     sx gr birthdate    guardian        cu tag
export const FIX_A: Dataset = [
  stu('100', 1, 10001, 'Abbott', 'Allan', 'James', 'M', 12, '2008-12-04', 'Rita Abbott', 11),
  stu('100', 2, 10002, 'Abbott', 'Beth', 'Ann', 'F', 10, '2010-12-06', 'Tom Abbott', 11),
  stu('100', 3, 10003, 'Carson', 'Dana', '', 'F', 12, '2008-12-05', 'Lee Carson', 0),
  stu('100', 4, 10004, 'Davidson', 'Eli', 'Paul', 'M', 11, '2009-03-15', 'Marie Lopez', 12),
  stu('100', 5, 10005, 'Edwards', 'Fay', 'Rae', 'F', 9, '2011-08-20', 'Ben Edwards', 0),
  stu('100', 6, 10006, 'Johnson', 'Gus', 'Lee', 'M', 10, '2010-01-09', 'Ana Johnson', 12),
  stu('100', 7, 10007, 'Garcia', 'Hana', '', 'F', 12, '2008-05-30', 'Luis Perez', 11),
  stu('100', 8, 10008, 'Nelson', 'Ian', 'Cole', 'M', 9, '2011-11-11', 'Kay Nelson', 0),
  stu('100', 9, 10009, 'Owens', 'Jo', 'Ann', 'F', 11, '2009-12-31', 'Dee Owens', 12),
  stu('100', 10, 10010, 'Peterson', 'Kim', '', 'F', 10, '2010-09-02', 'Cho Kim', 11),
  stu('100', 11, 10011, 'Robinson', 'Lou', 'J', 'M', 12, '2008-02-14', 'Pat Robinson', 12),
  stu('100', 12, 10012, 'Smith', 'Max', '', 'M', 9, '2011-06-01', 'Joan Smith', 0, 'I'),
  stu('100', 13, 10013, 'Smith', 'Nia', '', 'F', 11, '2009-04-22', 'Joan Smith', 11),
  stu('100', 14, 10014, 'Zhang', 'Omar', '', 'M', 12, '2008-10-10', 'Wei Zhang', 0, 'I'),
  stu('200', 1, 20001, 'Abbott', 'Cal', '', 'M', 10, '2010-05-05', 'Sue Abbott', 21),
];

// Phase 2: hand-written grade and attendance records for FIX_A.
//   grd(school, student#, period, course#, section, teacher#, mark 1, mark 2)
export const FIX_A_GRD: GradeRec[] = [
  grd('100', 1, 1, '1140', 1, 24, 'F', 'B'), // Allan Abbott: an F in marking period 1
  grd('100', 1, 3, '3320', 2, 42, 'A-', 'A'),
  grd('100', 2, 2, '2230', 1, 33, 'F', 'F'), // Beth Abbott: two Fs in marking period 1
  grd('100', 2, 5, '5510', 1, 61, 'F', 'C'),
  grd('100', 3, 4, '1140', 2, 24, 'A', 'A-'), // Dana Carson
  grd('100', 12, 1, '1110', 1, 21, 'F', 'D'), // Max Smith (inactive): an F
  grd('200', 1, 2, '1120', 1, 22, 'B+', 'F'), // Cal Abbott at school 200 shares student number 1 with Allan
  grd('200', 1, 8, '9010', 1, 0, 'A', 'A'),
];

//   attRec(school, student#, date, all-day code)
export const FIX_A_ATT: AttRec[] = [
  attRec('100', 1, '2026-11-16', 'U'),
  attRec('100', 1, '2026-11-17', 'I'),
  attRec('100', 2, '2026-11-16', 'X'),
  attRec('100', 3, '2026-11-16', 'U'),
  attRec('100', 3, '2026-11-20', 'U'),
  attRec('100', 12, '2026-11-16', 'U'), // inactive student
  attRec('200', 1, '2026-11-16', 'U'),
];

export const BUNDLE_A: Bundle = { students: FIX_A, grades: FIX_A_GRD, att: FIX_A_ATT };
export const BUNDLE_B: Bundle = CHECK;
