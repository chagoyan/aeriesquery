import type { Dataset } from '../engine/types';
import { stu } from './helpers';

/**
 * A second, hand-built set of fictional students. The answer checker runs every query
 * against this set as well as the practice data, so a wrong condition cannot pass just
 * because it happens to match the same rows on one data set. For example, LN : SO matches
 * the same rows as LN : SON on the practice data but not here (Sosa).
 */
export const CHECK_STUDENTS: Dataset = [
  stu('100', 1, 30001, 'Sosa', 'Alex', '', 'M', 11, '2009-07-07', 'Maria Sosa', 5),
  stu('100', 2, 30002, 'Bell', 'Cara', '', 'F', 12, '2008-12-06', 'Dan Bell', 0),
  stu('100', 3, 30003, 'Moss', 'Drew', '', 'M', 12, '2008-12-04', 'Lena Fox', 5),
  stu('100', 4, 30004, 'Hanson', 'Eve', '', 'F', 10, '2010-03-03', 'Roy Hanson', 0),
  stu('100', 5, 30005, 'Ito', 'Finn', '', 'M', 9, '2011-12-05', 'Aiko Ito', 7),
  stu('100', 6, 30006, 'Young', 'Gia', '', 'F', 10, '2010-10-10', 'Sam Young', 5),
  stu('100', 7, 30007, 'Cruz', 'Hugo', '', 'M', 12, '2008-09-09', 'Ana Ruiz', 7),
  stu('100', 8, 30008, 'Mason', 'Iris', '', 'F', 11, '2009-05-05', 'Kai Mason', 0),
  stu('100', 9, 30009, 'Park', 'Jin', '', 'M', 9, '2011-11-30', 'Min Park', 7, 'I'),
  stu('200', 1, 40001, 'Bell', 'Kyle', '', 'M', 11, '2009-02-02', 'Dan Bell', 31),
];
