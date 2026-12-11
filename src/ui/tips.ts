// Help text for the "?" buttons and hover tips. Every example is run through the engine in tests/tips.test.ts,
// so a tip can never show a query the lab rejects.
export interface Tip {
  /** One or two plain sentences. */
  text: string;
  /** A query the learner can load into the editor. */
  example?: string;
  /** What the example does, in a few words. */
  exampleNote?: string;
}

export const PANEL_TIPS: Record<string, Tip> = {
  commands: {
    text: 'A query starts with a command. LIST shows records, one row each. TOTAL counts them. KEEP and SKIP unlock after exercises 1 to 9.',
    example: 'LIST STU LN FN GR',
    exampleNote: 'Shows last name, first name and grade for every student',
  },
  sort: {
    text: 'BY sorts the output by one or more fields. Add ^ after the field to sort backward.',
    example: 'LIST STU LN FN GR BY GR LN',
    exampleNote: 'Sorts by grade, then by last name',
  },
  filter: {
    text: 'IF keeps only the records that match a condition. Join conditions with AND or OR. AND is applied before OR, and parentheses override that.',
    example: 'LIST STU LN GR IF ( GR = 9 OR GR = 10 ) AND SX = F',
    exampleNote: 'Girls in grade 9 or 10',
  },
  comparison: {
    text: 'Comparisons go between a field and a value after IF. = equals, # not equal, : contains, ; does not contain.',
    example: 'LIST STU LN FN IF LN : SON',
    exampleNote: 'Last names that contain SON',
  },
  tables: {
    text: 'The table comes right after the command. A path can start at STU, MST, CRS or TCH. Related tables follow, and each must relate to a table before it: STU SEC MST CRS TCH works (TCH relates to MST), STU TCH gives each student\u2019s own teacher, MST CRS TCH lists sections, but STU MST SEC returns no data (MST does not relate to STU). The list shows the tables you can add.',
    example: 'LIST STU SEC MST CRS TCH STU.LN MST.PD CRS.CO TCH.TE',
    exampleNote: 'Each student\u2019s classes with period, course title and teacher',
  },
  fields: {
    text: 'Fields are the columns you want. With one table, type the code (LN). With more than one table, write the table first (STU.LN, MST.PD).',
    example: 'LIST STU ID LN FN GR',
    exampleNote: 'Four fields from the student table',
  },
  special: {
    text: 'Special items build a new column from a field. STU.NM joins last and first name. .MONTH, .YEAR and .YEARS split a date or count years from it. ? after a code field (CSE.DI?) shows the code\u2019s description.',
    example: 'LIST STU STU.NM BD BD.YEARS IF GR = 12',
    exampleNote: 'Seniors with full name, birthdate and age',
  },
  math: {
    text: 'Wrap arithmetic in (( and )) in a LIST field list, with a space after (( and before )). Inside, + - * / work with or without spaces. Whole numbers divide to a whole number, so start with 1.0 * for decimals. Dividing by zero is an error: leave those rows out with IF.',
    example: 'LIST STU AHS STU.NM AHS.PR AHS.EN (( 1.0 * AHS.PR / AHS.EN * 100 )) IF AHS.EN # 0',
    exampleNote: 'Percent of days present, as a decimal',
  },
};

export const CHIP_TIPS: Record<string, string> = {
  LIST: 'Show records as rows. Example: LIST STU LN FN',
  TOTAL: 'Count records instead of listing them. Example: TOTAL STU IF GR = 9',
  KEEP: 'Keep only the students that match. Unlocks after exercises 1 to 9.',
  SKIP: 'Remove the students that match. Unlocks after exercises 1 to 9.',
  CHANGE: 'Changes data in real Aeries. Not simulated here.',
  BY: 'Sort by the field that follows. Example: BY LN',
  '^': 'Reverse the sort order. Example: BY LN ^',
  IF: 'Start a condition. Example: IF GR = 10',
  OR: 'Either condition can match. Example: IF GR = 9 OR GR = 10',
  AND: 'Both conditions must match. Example: IF GR = 9 AND SX = F',
  '(': 'Group conditions so they are checked together. Put a space on each side: ( GR = 9 OR GR = 10 )',
  ')': 'Close a group.',
  '=': 'Equals. Example: IF GR = 11',
  '#': 'Not equal. Example: IF GR # 12',
  '>': 'Greater than. Example: IF GR > 10',
  '>=': 'Greater than or equal. Example: IF GR >= 11',
  '<': 'Less than. Example: IF GR < 11',
  '<=': 'Less than or equal. Example: IF GR <= 10',
  ':': 'Contains. Example: IF LN : SON',
  ';': 'Does not contain. Example: IF LN ; SON',
};

/** Every example above, for the test. */
export const ALL_EXAMPLES: string[] = Object.values(PANEL_TIPS).flatMap((t) => (t.example ? [t.example] : []));
