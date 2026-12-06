# Aeries Query Practice Lab (Phases 1 to 6)

Unofficial, browser-only practice simulator for Aeries Query. All data is fictional. Nothing connects to Aeries.

## Use it
Open **https://aeriesquery.netlify.app/** in a browser. Type queries or build them with the clickable panels. Ctrl/Cmd+Enter runs.

For offline use, run `npm run build` and open `dist/index.html`: one file with everything inlined.

## Develop
    npm install
    npm run dev        # dev server
    npm run build      # typecheck + single-file build to dist/index.html
    npm test           # 379 engine, join, checker, data and UI-logic tests
    npm run e2e        # Playwright browser check against dist (build first; first time: npx playwright install chromium)

Every push to `main` deploys to Netlify using `netlify.toml`, which runs the tests first; a failing test stops the deploy.

## Branding
CHS Technology Pathway colors from the logo: black `#1A1A1A`, orange `#C1541C`, dark orange `#A2440F` (used for orange text, so it keeps 4.5:1 contrast) and light orange `#F0A868` on the black header. The original logo is `brand/chs-technology-pathway-logo.png`. The header logo (128 px) and the favicon (64 px) in `src/assets/` were made from it with `sips -Z`. The build inlines both, so `dist/index.html` is still one file.

## Scope
- Phase 1: LIST/TOTAL on STU with fields, BY (DESC/REV/^), IF with = # < > >= <= : ; AND/OR/parentheses, NM/MI, BD date functions (.DAY .MONTH .YEAR .YEARS, fixed "today" 12/05/2026), Include Inactive (STU.TG blank = active; "I" assumed inactive), save/load, result-grid sort/filter, guided exercises 1 to 7 plus optional 10.
- Phase 2: two-table paths STU GRD (marks M1/M2, period, course, section, teacher) and STU ATT (all-day code AL, date DT). Table-qualified fields are required whenever a query names more than one table (STU.LN, GRD.M1). Rows join on school code plus student number. The results window shows the record count and the student count when they differ, and a legend for attendance codes. Exercises 8 and 9. TOTAL STU GRD/ATT IF ... counts records. GRD and ATT cannot start a path, and period codes (ATT.A0 to A9) are rejected with guidance. Longer table paths arrive in Phase 5.
- Phase 3: optional KEEP/SKIP practice mode, unlocked after exercises 1 to 9. KEEP STU IF / SKIP STU IF preview the matching students and add a stacking filter; every later LIST/TOTAL that starts at STU (including table paths) sees only the students in view. Filter history, a banner on every screen, Undo Last KEEP/SKIP, Reset (now enabled), the Keep Students bar ("Kept from results"). New leaves filters in place. Filters are not saved between reloads, and exercise checks ignore them. CHANGE says "Not simulated in this lab."
- Phase 4: capstone exercise 11 ("Simulator exercise. Not a paste-ready Aeries query."). Step 1 is a STU GRD query for M1 = F; a separate analysis panel then counts distinct failing class records per student and combines them with seeded days present / days enrolled (modeled on AHS.PR / AHS.EN). Flag = attendance >= 90.0% (unrounded) AND F count >= 2; zero enrolled shows "n/a (0 days enrolled)" and is never flagged. The panel flags only from a result that is exactly the M1 = F records in view; any other STU GRD result gets a message saying how many records differ, and no flags. The panel shows the query its result came from and the Include Inactive and KEEP/SKIP settings it ran with, and says so when another query has run since or those settings have changed. The panel explains the nightly Attendance History and Analytics/ATT-permission dependencies and invents no Aeries percent field.
- Phase 5: class schedules and table paths. SEC (student classes), MST (master schedule: period, course, teacher, room, term Y/F/S), CRS (course title) and TCH (teacher name, email, room). A teacher is school code plus teacher number, and each school has its own teachers: school 200 reuses the class-teacher numbers for different people. A path can name several tables, each related to the one before it: STU SEC MST CRS TCH, and GRD can be followed by CRS and TCH. A broken path (STU MST SEC) runs and returns "Your query does not return any data!" with an explanation of which tables can follow, as Aeries does, instead of an error. Each table appears once, STU only first, and a field from a table outside the path is rejected. Section numbers are unique within a school, and joins never cross schools. Clicking a table extends the path only along documented relations. Optional exercise 12, unlocked after exercise 8.
- Phase 6: Tier II queries. STU TCH finds a student's teacher through STU.CU at the student's own school (CU 0 gives no row). Paths can also start at MST, CRS or TCH (LIST MST CRS TCH gives one row per section); STU fields are rejected on a path without STU. AHS holds yearly attendance totals (EN, PR, AB, AE, AU, TD, SU) and follows STU or STU TCH. Math in the field list: (( ... )) with + - * / and parentheses, written with or without spaces around them as in the Aeries examples (AHS.PR/AHS.EN); whole numbers divide to whole numbers, 1.0 * makes decimals, dividing by zero is an error, and math is refused in TOTAL, BY and IF. Special education: STU IDN CSE (IDN is a link table with no fields), STU FOF for 504 plans and STU FOF FAP for accommodations; each accommodation belongs to one plan, so a student's ended plan never lends its accommodations to the active one. = NULL and # NULL test blank dates. A ? after a code field (CSE.DI?, FAP.CD?, CON.RL?, STU.LF?) shows its description. CON (parents and guardians; primary contact CON.PC = Y), TST (Summative ELPAC: overall record TST.ID = ELPAC AND TST.PT = 0, level TST.PL 1 to 4) and FLG (medical alert flags, with no health details) follow STU. Extra STU fields: SEM (school email), CNS (counselor) and LF (language fluency). Every name, email (.invalid domain), phone number and record is invented. Optional exercises 13 to 16, each unlocked after exercise 8.
- All phases: help buttons and hover tips offer a loadable example, and `tests/tips.test.ts` runs every example through the engine.

## Assumptions (Simulator-assumed)
AND binds before OR; text compares case-insensitively; bare right-hand word is a field if it is a STU field code, else text; a right-hand TABLE.FIELD whose first part is a table code must be a valid field in the path, or the query is rejected (quote it to mean text); TOTAL with no fields gives one overall count; joined rows sort by student name then the second table's fields; Include Inactive limits the STU side; a teacher is school code plus teacher number (Aeries documents TCH.TN linking to STU.CU, but not the TCH key fields); a 504 accommodation links to its plan by school, student number and a plan number internal to the lab (Aeries does not document the FAP to FOF link); math needs a space after (( and before )) (every Aeries example has one; inside, + - * / may be written with or without spaces); GRD/ATT meanings, marks and the course catalog are invented; inactive code "I"; grid filter = contains. Every rule is tagged by source tier in the app's Reference tab.

## Sources
Listed with URLs in the Reference tab (Official / Aeries-hosted / Secondary / Simulator-assumed).

## Checker independence
Answers are graded by running the learner's query on the practice data and a second dataset and comparing with hand-computed expectations in `tests/fixtures.ts`; grid sorting/filtering never affects grading.
