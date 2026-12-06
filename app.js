const students = [
  { ID: 1001, FN: "Mia", LN: "Chen", GR: 12, SC: 100 },
  { ID: 1002, FN: "Noah", LN: "Garcia", GR: 10, SC: 100 },
  { ID: 1003, FN: "Ava", LN: "Patel", GR: 9, SC: 200 },
  { ID: 1004, FN: "Eli", LN: "Johnson", GR: 12, SC: 200 },
  { ID: 1005, FN: "Zoe", LN: "Williams", GR: 11, SC: 100 },
  { ID: 1006, FN: "Leo", LN: "Martinez", GR: 9, SC: 200 }
];

const challenges = [
  {
    title: "Let's start with a list",
    description: "Show the student ID, first name, last name, and grade level for all students in the student table.",
    hint: "Start with LIST STU, then add the fields ID, FN, LN, and GR.",
    fields: ["ID", "FN", "LN", "GR"]
  },
  {
    title: "Find the seniors",
    description: "List the first name, last name, and grade level of students in grade 12.",
    hint: "Use IF GR = 12 after the fields FN, LN, and GR.",
    fields: ["FN", "LN", "GR"], condition: ["GR", "=", "12"]
  },
  {
    title: "Meet the ninth graders",
    description: "List the student ID, first name, and last name of students in grade 9.",
    hint: "List ID, FN, and LN, then filter with IF GR = 9.",
    fields: ["ID", "FN", "LN"], condition: ["GR", "=", "9"]
  },
  {
    title: "Students at a school",
    description: "List the first name, last name, and school code of students at school 100.",
    hint: "List FN, LN, and SC, then use IF SC = 100.",
    fields: ["FN", "LN", "SC"], condition: ["SC", "=", "100"]
  }
];

const $ = (id) => document.getElementById(id);
let currentChallenge = 0;
const completed = new Set();

function showChallenge() {
  const challenge = challenges[currentChallenge];
  $("challenge-number").textContent = `CHALLENGE ${String(currentChallenge + 1).padStart(2, "0")} / ${String(challenges.length).padStart(2, "0")}`;
  $("challenge-title").textContent = challenge.title;
  $("challenge-description").textContent = challenge.description;
  $("hint").textContent = challenge.hint;
  $("hint").hidden = true;
  $("hint-button").innerHTML = "<span>✧</span> Need a hint?";
  $("previous-button").disabled = currentChallenge === 0;
  $("next-button").disabled = currentChallenge === challenges.length - 1;
  $("query-input").value = "";
  clearResults();
}

function clearResults() {
  $("feedback").textContent = "";
  $("feedback").className = "feedback";
  $("results-count").textContent = "";
  $("results").className = "empty-results";
  $("results").innerHTML = '<div class="empty-icon">⌁</div><strong>Ready when you are</strong><p>Run your query to see your results here.</p>';
}

function parseQuery(input) {
  const tokens = input.trim().toUpperCase().split(/\s+/);
  if (tokens[0] !== "LIST" || tokens[1] !== "STU") {
    throw new Error("Start your query with LIST STU.");
  }
  const ifIndex = tokens.indexOf("IF", 2);
  const fields = tokens.slice(2, ifIndex === -1 ? undefined : ifIndex);
  const validFields = Object.keys(students[0]);
  if (!fields.length || fields.some((field) => !validFields.includes(field))) {
    throw new Error("Add valid STU fields after LIST STU. Check the quick reference for field names.");
  }
  let condition;
  if (ifIndex !== -1) {
    condition = tokens.slice(ifIndex + 1);
    if (condition.length !== 3 || !validFields.includes(condition[0]) || !["=", "#", ">", "<", ">=", "<="].includes(condition[1]) || !/^[A-Z0-9]+$/.test(condition[2])) {
      throw new Error("Use a condition like IF GR = 12. Put spaces around the operator.");
    }
  }
  return { fields, condition };
}

function matchesCondition(student, condition) {
  if (!condition) return true;
  const [field, operator, value] = condition;
  const actual = student[field];
  const expected = typeof actual === "number" ? Number(value) : value;
  const left = typeof actual === "string" ? actual.toUpperCase() : actual;
  switch (operator) {
    case "=": return left === expected;
    case "#": return left !== expected;
    case ">": return left > expected;
    case "<": return left < expected;
    case ">=": return left >= expected;
    case "<=": return left <= expected;
  }
}

function runQuery() {
  let query;
  try {
    query = parseQuery($("query-input").value);
  } catch (error) {
    clearResults();
    $("feedback").className = "feedback error";
    $("feedback").textContent = error.message;
    return;
  }
  const rows = students.filter((student) => matchesCondition(student, query.condition));
  const challenge = challenges[currentChallenge];
  const fieldsMatch = query.fields.length === challenge.fields.length && challenge.fields.every((field) => query.fields.includes(field));
  const conditionMatches = JSON.stringify(query.condition || null) === JSON.stringify(challenge.condition || null);
  const correct = fieldsMatch && conditionMatches;
  if (correct) completed.add(currentChallenge);
  $("progress-count").textContent = `${completed.size} of ${challenges.length}`;
  $("feedback").className = `feedback ${correct ? "success" : "info"}`;
  $("feedback").textContent = correct ? "Nice work! You completed this challenge." : "Query ran successfully. Check the challenge and try again.";
  $("results-count").textContent = `${rows.length} ${rows.length === 1 ? "row" : "rows"}`;
  const results = $("results");
  results.className = "table-wrap";
  results.replaceChildren();
  const table = document.createElement("table");
  const header = table.createTHead().insertRow();
  query.fields.forEach((field) => {
    const cell = document.createElement("th");
    cell.scope = "col";
    cell.textContent = field;
    header.appendChild(cell);
  });
  const body = table.createTBody();
  rows.forEach((student) => {
    const row = body.insertRow();
    query.fields.forEach((field) => { row.insertCell().textContent = student[field]; });
  });
  results.appendChild(table);
  if (!rows.length) {
    const message = document.createElement("p");
    message.className = "no-rows";
    message.textContent = "No students matched this query.";
    results.appendChild(message);
  }
}

$("hint-button").addEventListener("click", () => {
  $("hint").hidden = !$("hint").hidden;
  $("hint-button").innerHTML = $("hint").hidden ? "<span>✧</span> Need a hint?" : "<span>✧</span> Hide hint";
});
$("previous-button").addEventListener("click", () => { if (currentChallenge > 0) { currentChallenge--; showChallenge(); } });
$("next-button").addEventListener("click", () => { if (currentChallenge < challenges.length - 1) { currentChallenge++; showChallenge(); } });
$("reset-button").addEventListener("click", () => { $("query-input").value = ""; clearResults(); $("query-input").focus(); });
$("run-button").addEventListener("click", runQuery);
$("query-input").addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") { event.preventDefault(); runQuery(); }
});
showChallenge();
