import type { AttRec, GradeRec } from '../engine/types';
import { attRec, grd } from './helpers';

/**
 * Hand-built grade and attendance records for the second check data set (CHECK_STUDENTS).
 * They are written so that plausible wrong answers differ from the right one here:
 * - Bell (80-2) has two F marks in marking period 1, and Park (inactive) has one.
 * - Marks include A-, so GRD.M1 : A and GRD.M1 = A return different rows.
 * - In M3 (2nd Prg) Sosa (80-1) has only an F-, so GRD.M3 = F misses him, and Bell (80-2) has two Fs. Ito (80-5) has a
 *   spring class (6620, MST.SM = S) with no marks yet, so a schedule without IF MST.SM # S lists one more class.
 * - U is the all-day code on several dates, so a code filter without the date, or a date without the code, differs.
 * - U records on 11/09/2026 and 11/20/2026 sit on the edges of exercise 9's date range, so > and < instead of >= and <=
 *   give a different count.
 */
export const CHECK_GRADES: GradeRec[] = [
  grd('80', 1, 1, '1130', 1, 23, 'F', 'B', 'C'),
  grd('80', 1, 2, '2220', 2, 32, 'B+', 'B', 'F-'),
  grd('80', 2, 2, '2230', 1, 33, 'F', 'C', 'F'),
  grd('80', 2, 4, '5510', 2, 61, 'F', 'D', 'F'),
  grd('80', 2, 6, '1140', 1, 24, 'A', 'A', 'A+'),
  grd('80', 3, 1, '1140', 2, 24, 'A-', 'A', 'A'),
  grd('80', 3, 3, '3320', 1, 42, 'D', 'F', 'D-'),
  grd('80', 4, 5, '1120', 1, 22, 'IP', 'B-', 'IP'),
  grd('80', 5, 2, '1110', 2, 21, 'A', 'A-', 'B+'),
  grd('80', 5, 6, '6620', 1, 72, '', '', ''),
  grd('80', 6, 7, '2220', 1, 32, 'C+', 'C', 'D+'),
  grd('80', 7, 1, '2240', 1, 34, 'B', 'B+', 'F'),
  grd('80', 9, 3, '1110', 1, 21, 'F', 'F', 'F'),
  grd('80', 10, 4, '1130', 1, 23, 'A', 'B+', 'B'),
  grd('80', 10, 8, '9010', 1, 0, 'A-', 'A', 'A-'),
];

export const CHECK_ATT: AttRec[] = [
  attRec('80', 1, '2026-11-16', 'U'),
  attRec('80', 2, '2026-11-16', 'U'),
  attRec('80', 2, '2026-11-17', 'U'),
  attRec('80', 3, '2026-11-16', 'X'),
  attRec('80', 4, '2026-11-13', 'U'),
  attRec('80', 5, '2026-11-16', 'U'),
  attRec('80', 6, '2026-11-16', 'T'),
  attRec('80', 9, '2026-11-16', 'U'),
  attRec('80', 7, '2026-11-09', 'U'),
  attRec('80', 8, '2026-11-20', 'U'),
  attRec('80', 10, '2026-11-16', 'U'),
  attRec('80', 10, '2026-11-20', 'I'),
];
