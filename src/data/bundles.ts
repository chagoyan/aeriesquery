import type { Bundle } from '../engine/types';
import { ATTENDANCE } from './attendance';
import { CHECK_ATT, CHECK_GRADES } from './checkBundle';
import { CHECK_STUDENTS } from './checkStudents';
import { GRADES } from './grades';
import { buildSchedule, CRS_RECS, TCH_RECS } from './schedule';
import { STUDENTS } from './students';
import { HISTORY } from './history';
import { buildTier2 } from './tier2';

const PRACTICE_SCHEDULE = buildSchedule(GRADES);
const CHECK_SCHEDULE = buildSchedule(CHECK_GRADES);
const PRACTICE_T2 = buildTier2(STUDENTS, ATTENDANCE, HISTORY);
const CHECK_T2 = buildTier2(CHECK_STUDENTS, CHECK_ATT);

/** The data the learner queries. */
export const PRACTICE: Bundle = {
  students: STUDENTS,
  grades: PRACTICE_SCHEDULE.grades,
  att: ATTENDANCE,
  sec: PRACTICE_SCHEDULE.sec,
  mst: PRACTICE_SCHEDULE.mst,
  crs: CRS_RECS,
  tch: TCH_RECS,
  ...PRACTICE_T2,
};

/** A second, different data set that the answer checker also runs every query against. */
export const CHECK: Bundle = {
  students: CHECK_STUDENTS,
  grades: CHECK_SCHEDULE.grades,
  att: CHECK_ATT,
  sec: CHECK_SCHEDULE.sec,
  mst: CHECK_SCHEDULE.mst,
  crs: CRS_RECS,
  tch: TCH_RECS,
  ...CHECK_T2,
};
