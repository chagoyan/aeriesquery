import { LAB_TODAY } from '../data/helpers';
import { COMPARISONS, isoToUs } from '../engine/schema';

/** The lab's user manual: how to use the Practice and Reference pages, for staff learning Aeries Query. */
export function Guide({ onOpen }: { onOpen: (tab: 'practice' | 'reference') => void }) {
  return (
    <div className="reference guide">
      <section className="card" aria-labelledby="guide-top">
        <h2 id="guide-top">How to use this lab</h2>
        <p>
          This lab teaches Aeries Query, the language behind the Query page in Aeries, with made-up students. You type a query, run it and read the result, the way you
          would in Aeries. Nothing here connects to Aeries, and every student, teacher and record is invented.
        </p>
        <nav aria-label="Guide contents">
          <ol className="guide-toc">
            <li><a href="#g-start">Start here</a></li>
            <li><a href="#g-practice">The Practice page</a></li>
            <li><a href="#g-results">Reading results</a></li>
            <li><a href="#g-exercises">Exercises</a></li>
            <li><a href="#g-keep">KEEP and SKIP practice</a></li>
            <li><a href="#g-saving">What the lab remembers</a></li>
            <li><a href="#g-reference">The Reference page and its source tags</a></li>
            <li><a href="#g-real">From the lab to real Aeries</a></li>
            <li><a href="#g-card">Quick reference</a></li>
          </ol>
        </nav>
      </section>

      <section className="card" id="g-start" aria-labelledby="g-start-h">
        <h2 id="g-start-h">Start here</h2>
        <ol>
          <li>
            Open{' '}
            <button type="button" className="link-btn" onClick={() => onOpen('practice')}>
              Practice
            </button>{' '}
            and pick exercise 1 in the Exercises list.
          </li>
          <li>Read the task in the exercise card under the Query box.</li>
          <li>Type the query, or build it by clicking the panels. Press Run, or Ctrl+Enter (Cmd+Enter on a Mac).</li>
          <li>The results open in a window, and the exercise card says whether your query does what the task asks.</li>
        </ol>
        <p>
          The lab is one school, Coalinga High School (school 80). &ldquo;Today&rdquo; is always {isoToUs(LAB_TODAY)}, so ages and grading periods never change from one day
          to the next.
        </p>
      </section>

      <section className="card" id="g-practice" aria-labelledby="g-practice-h">
        <h2 id="g-practice-h">The Practice page</h2>
        <h3>The Query box</h3>
        <p>
          Type a query here, such as <code className="mono">LIST STU ID LN FN</code>. The line under the box says what to add next. Its tag shows where the wording comes
          from: <strong>Aeries wording</strong> is what Aeries itself shows, and <strong>Simulator wording</strong> is the lab&apos;s own.
        </p>
        <h3>The panels</h3>
        <p>
          The panels under the Query box list what you can add: Commands, Tables, Fields, comparison symbols, IF, AND and OR, BY, special items, math and the things
          the lab does not simulate. Click an item to put it in the query at the cursor. Click any <strong>?</strong> for help with an example. The Tables panel lists
          only the tables that relate to a table already in your query, and the Fields panel lists the fields of the tables in it.
        </p>
        <h3>The buttons</h3>
        <ul>
          <li><strong>New</strong> clears the Query box.</li>
          <li><strong>Run</strong> runs the query and opens the results.</li>
          <li><strong>Save</strong> and <strong>Load</strong> keep queries by name. Load puts a query in the box without running it.</li>
          <li><strong>Reset</strong> clears every KEEP and SKIP filter (see below).</li>
        </ul>
        <h3>Include Inactive Students</h3>
        <p>
          Like the checkbox in Aeries, it adds the students who have left (STU.TG is not blank). Leave it off unless a task asks for inactive students.
        </p>
      </section>

      <section className="card" id="g-results" aria-labelledby="g-results-h">
        <h2 id="g-results-h">Reading results</h2>
        <ul>
          <li>
            A <strong>LIST</strong> result has one row per record. Each column is headed with the field&apos;s description (Last Name, Student ID), as in Aeries; the lab
            adds the field code in small type under it.
          </li>
          <li>
            A <strong>TOTAL</strong> result counts records. As in Aeries, the count comes first, in a column headed <strong>Total Rcds</strong>, and the other columns are
            headed with field codes (GR, DS).
          </li>
          <li>
            When a query has more than one table, the window says what one row is (one class, one grade record, one disposition) and how many students the rows
            belong to.
          </li>
          <li>
            Click a column heading to sort by it; click again for descending, and again to clear. Each column also has a Filter. Sorting and filtering change only what
            you see, not your query.
          </li>
          <li>Results show 400 rows per page, as Aeries does by default. Use Previous and Next for more.</li>
          <li>Close the window, or press Escape, to go back to your query.</li>
        </ul>
      </section>

      <section className="card" id="g-exercises" aria-labelledby="g-exercises-h">
        <h2 id="g-exercises-h">Exercises</h2>
        <p>
          The Exercises list shows each exercise with a badge: <strong>Done</strong>, <strong>Optional</strong> or <strong>Locked</strong>. A finished exercise&apos;s
          button also turns green. A locked exercise opens when you finish the one it names.
        </p>
        <ul>
          <li>
            Each exercise has one or more steps. Run your query, and the lab checks it against the task. It checks with a second set of students too, so a query that
            only happens to give the right rows is caught.
          </li>
          <li>
            <strong>Hint</strong> gives a clue. <strong>Show example solution</strong> shows one query that works, and <strong>Put it in the query box</strong> copies it in.
            Other queries that give the same result pass too.
          </li>
          <li>Some steps ask a short question after your query passes. The explanation stays under the step once you answer it.</li>
          <li><strong>Load example</strong> puts an exercise&apos;s example query in the box, to try before the steps.</li>
          <li><strong>Reset exercise progress</strong>, under the list, starts every exercise over.</li>
        </ul>
        <h3>A suggested path</h3>
        <ul>
          <li>Exercises 1 to 9 are the core: LIST, columns and sorting, IF conditions, TOTAL, fixing broken queries, grades and attendance.</li>
          <li>Exercise 11 puts them together. It is a simulator exercise: its analysis panel is part of the lab, not of Aeries.</li>
          <li>Exercises 10 and 12 to 16 are optional topics: dates and ages, classes and teachers, attendance percentages, IEP and 504 students, and contacts, ELPAC levels and health flags.</li>
          <li>Exercises 17 to 19 build the Tier II exports: the class schedule, the counts for each student, and the student list with its Y/N columns.</li>
        </ul>
      </section>

      <section className="card" id="g-keep" aria-labelledby="g-keep-h">
        <h2 id="g-keep-h">KEEP and SKIP practice</h2>
        <p>
          Finishing exercises 1 to 9 unlocks KEEP and SKIP. <code className="mono">KEEP STU IF ...</code> keeps only the matching students, and{' '}
          <code className="mono">SKIP STU IF ...</code> sets them aside. Each one stacks on the ones before, and every later query that starts at STU sees only the
          students in view. A banner shows the filters in use; <strong>Undo Last KEEP/SKIP</strong> removes the latest and <strong>Reset</strong> removes them all. In a
          result, <strong>Keep Students</strong> keeps exactly the students in that result. Filters are not saved when you reload the page, and exercise checks ignore
          them.
        </p>
      </section>

      <section className="card" id="g-saving" aria-labelledby="g-saving-h">
        <h2 id="g-saving-h">What the lab remembers</h2>
        <p>
          Saved queries and exercise progress stay in this browser on this computer. Nothing is sent anywhere, so another computer or browser starts fresh, and
          clearing the browser&apos;s site data erases them.
        </p>
      </section>

      <section className="card" id="g-reference" aria-labelledby="g-reference-h">
        <h2 id="g-reference-h">The Reference page and its source tags</h2>
        <p>
          <button type="button" className="link-btn" onClick={() => onOpen('reference')}>
            Reference
          </button>{' '}
          lists every field the lab has (search by code or description), the rules it follows, what it does not simulate, and its sources. Each field and rule carries a
          tag that says how sure it is about real Aeries:
        </p>
        <ul className="sources">
          <li>
            <span className="tag tag-official">Official</span>
            <div>From Aeries itself: its documentation, or screens and Db Defs prints from Coalinga High School&apos;s own Aeries.</div>
          </li>
          <li>
            <span className="tag tag-aeries-hosted">Aeries-hosted, community-sourced</span>
            <div>From the Aeries support site&apos;s query articles and query banks.</div>
          </li>
          <li>
            <span className="tag tag-secondary">Secondary</span>
            <div>From other sources, such as another district&apos;s training material. Used for examples only.</div>
          </li>
          <li>
            <span className="tag tag-assumed">Simulator-assumed</span>
            <div>The lab&apos;s own choice where no source says. Check it in Aeries before you rely on it.</div>
          </li>
        </ul>
      </section>

      <section className="card" id="g-real" aria-labelledby="g-real-h">
        <h2 id="g-real-h">From the lab to real Aeries</h2>
        <ul>
          <li>
            A query that passes here can be typed into the Query page in Aeries. Expect real tables to have more fields, more codes and far more records than the lab.
          </li>
          <li>
            Anything tagged Simulator-assumed, and exercise 11&apos;s analysis panel, may not match Aeries. The Reference page&apos;s Not simulated section lists what the
            lab leaves out, such as CHANGE, Excel export and reports.
          </li>
          <li>
            Do not type real student names, IDs or records into the lab. Practice here with the made-up students, and run real queries only in Aeries.
          </li>
        </ul>
      </section>

      <section className="card" id="g-card" aria-labelledby="g-card-h">
        <h2 id="g-card-h">Quick reference</h2>
        <div className="table-scroll" tabIndex={0} aria-label="Quick reference table">
          <table className="ref-table">
            <thead>
              <tr>
                <th scope="col">Write</th>
                <th scope="col">Meaning</th>
              </tr>
            </thead>
            <tbody>
              <tr><td className="mono">LIST STU ID LN FN</td><td>List fields, one row per record.</td></tr>
              <tr><td className="mono">TOTAL STU GR BY GR</td><td>Count records for each value. Every TOTAL field must also be after BY.</td></tr>
              <tr><td className="mono">BY LN FN</td><td>Sort. DESC, REV or ^ after a field reverses it.</td></tr>
              <tr><td className="mono">IF GR = 9 AND SX = F</td><td>Keep only matching records. AND is read before OR; use ( ) to group.</td></tr>
              <tr><td className="mono">LIST STU GRD STU.LN GRD.M3</td><td>More than one table: write each field with its table code.</td></tr>
              <tr><td className="mono">LF?</td><td>Adds a code&apos;s description. In the field list of a LIST only.</td></tr>
              <tr><td className="mono">IF FOF.ED = NULL</td><td>A blank date. # NULL means the date is filled in.</td></tr>
              <tr><td className="mono">STU.BD.YEARS</td><td>Years from a date to today (an age). Also .DAY, .MONTH and .YEAR.</td></tr>
              <tr><td className="mono">(( AHS.PR * 100 / AHS.EN ))</td><td>Math in a LIST column. Write 1.0 * first for decimals.</td></tr>
              {COMPARISONS.map((c) => (
                <tr key={c.token}>
                  <td className="mono">{c.token}</td>
                  <td>{c.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
