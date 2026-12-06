# Aeries Query Practice Lab (Phases 1 to 4)

Unofficial, browser-only practice simulator for Aeries Query. All data is fictional. Nothing connects to Aeries.

## Use it
Open `dist/index.html` in a browser (single file, works offline). Type queries or build them with the clickable panels. Ctrl/Cmd+Enter runs.

## Develop
    npm install
    npm run dev        # dev server
    npm run build      # typecheck + single-file build to dist/index.html
    npm test           # 346 engine, join, checker, data and UI-logic tests
    npm run e2e        # Playwright browser check against dist (needs `playwright` installed)

## Scope
Phase 1: LIST/TOTAL on STU with fields, BY (DESC/REV/^), IF with = # < > >= <= : ; AND/OR/parentheses, NM/MI, BD date functions (.DAY .MONTH .YEAR .YEARS, fixed "today" 12/05/2026), Include Inactive (STU.TG blank = active; "I" assumed inactive), save/load, result-grid sort/filter, guided exercises 1 to 7 plus optional 10.
Phase 2: two-table paths STU GRD (marks M1/M2, period, course, section, teacher) and STU ATT (all-day code AL, date DT). Table-qualified fields are required in a two-table query (STU.LN, GRD.M1). Rows join on school code plus student number. The results window shows the record count and the student count when they differ, and a legend for attendance codes. Exercises 8 and 9. TOTAL STU GRD/ATT IF ... counts records. Wrong table order, a third table, standalone GRD/ATT and period codes (ATT.A0 to A9) are rejected with guidance.
Phase 3: optional KEEP/SKIP practice mode, unlocked after exercises 1 to 9. KEEP STU IF / SKIP STU IF preview the matching students and add a stacking filter; every later LIST/TOTAL (including two-table queries) sees only the students in view. Filter history, a banner on every screen, Undo Last KEEP/SKIP, Reset (now enabled), the Keep Students bar ("Kept from results"). New leaves filters in place. Filters are not saved between reloads, and exercise checks ignore them. CHANGE says "Not simulated in this lab."
Phase 4: capstone exercise 11 ("Simulator exercise. Not a paste-ready Aeries query."). Step 1 is a STU GRD query for M1 = F; a separate analysis panel then counts distinct failing class records per student and combines them with seeded days present / days enrolled (modeled on AHS.PR / AHS.EN). Flag = attendance >= 90.0% (unrounded) AND F count >= 2; zero enrolled shows "n/a (0 days enrolled)" and is never flagged. The panel explains the nightly Attendance History and Analytics/ATT-permission dependencies and invents no Aeries percent field.

## Assumptions (Simulator-assumed)
AND binds before OR; text compares case-insensitively; bare right-hand word is a field if it is a STU field code, else text; TOTAL with no fields gives one overall count; joined rows sort by student name then the second table's fields; Include Inactive limits the STU side; GRD/ATT meanings, marks and the course catalog are invented; inactive code "I"; grid filter = contains. Every rule is tagged by source tier in the app's Reference tab.

## Sources
Listed with URLs in the Reference tab (Official / Aeries-hosted / Secondary / Simulator-assumed).

## Checker independence
Answers are graded by running the learner's query on the practice data and a second dataset and comparing with hand-computed expectations in `tests/fixtures.ts`; grid sorting/filtering never affects grading.
