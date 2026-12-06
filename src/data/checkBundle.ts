import type { AttRec, GradeRec } from '../engine/types';
import { attRec, grd } from './helpers';

/**
 * Hand-built grade and attendance records for the second check data set (CHECK_STUDENTS).
 * They are written so that plausible wrong answers differ from the right one here:
 * - Student number 1 exists at both schools (Sosa at 100, Kyle Bell at 200) with different marks, so a join
 *   on student number alone returns the wrong rows.
 * - Bell (100-2) has two F marks in marking period 1, and Park (inactive) has one.
 * - Marks include A-, so GRD.M1 : A and GRD.M1 = A return different rows.
 * - U is the all-day code on several dates, so a code filter without the date, or a date without the code, differs.
 */
export const CHECK_GRADES: GradeRec[] = [
  grd('100', 1, 1, '1130', 1, 23, 'F', 'B'),
  grd('100', 1, 2, '2220', 2, 32, 'B+', 'B'),
  grd('100', 2, 2, '2230', 1, 33, 'F', 'C'),
  grd('100', 2, 4, '5510', 2, 61, 'F', 'D'),
  grd('100', 2, 6, '1140', 1, 24, 'A', 'A'),
  grd('100', 3, 1, '1140', 2, 24, 'A-', 'A'),
  grd('100', 3, 3, '3320', 1, 42, 'D', 'F'),
  grd('100', 4, 5, '1120', 1, 22, 'I', 'B-'),
  grd('100', 5, 2, '1110', 2, 21, 'A', 'A-'),
  grd('100', 6, 7, '2220', 1, 32, 'C+', 'C'),
  grd('100', 7, 1, '2240', 1, 34, 'B', 'B+'),
  grd('100', 9, 3, '1110', 1, 21, 'F', 'F'),
  grd('200', 1, 4, '1130', 1, 23, 'A', 'B+'),
  grd('200', 1, 8, '9010', 1, 0, 'A-', 'A'),
];

export const CHECK_ATT: AttRec[] = [
  attRec('100', 1, '2026-11-16', 'U'),
  attRec('100', 2, '2026-11-16', 'U'),
  attRec('100', 2, '2026-11-17', 'U'),
  attRec('100', 3, '2026-11-16', 'X'),
  attRec('100', 4, '2026-11-13', 'U'),
  attRec('100', 5, '2026-11-16', 'U'),
  attRec('100', 6, '2026-11-16', 'T'),
  attRec('100', 9, '2026-11-16', 'U'),
  attRec('200', 1, '2026-11-16', 'U'),
  attRec('200', 1, '2026-11-20', 'I'),
];
