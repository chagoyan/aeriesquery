const { chromium } = require('playwright');
const path = require('path');
const url = 'file://' + path.resolve(__dirname, '../dist/index.html');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  const box = page.locator('#query-box');
  const chip = (panel, code) => page.locator(`[data-panel="${panel}"] button:has(.chip-code:text-is("${code}"))`).first();
  const run = () => page.getByRole('button', { name: 'Run', exact: true }).click();
  const gridText = async () => (await page.locator('.grid').innerText()).replace(/\s+/g, ' ');
  const closeDlg = () => page.locator('.dialog.results .dialog-head button').click();

  ok((await page.locator('.banner').count()) === 0 && !/Unofficial/.test(await page.locator('body').innerText()), 'no unofficial-simulator notice');
  ok(/Not affiliated with Aeries Software/.test(await page.locator('footer.foot').innerText()), 'footer still says not affiliated with Aeries Software');
  const hlColors = await page.locator('.panel.hl').first().evaluate((e) => { const c = getComputedStyle(e); return `${c.backgroundColor} ${c.borderTopColor}`; });
  ok(hlColors === 'rgb(253, 230, 212) rgb(193, 84, 28)', `next-step highlight is the orange tint, not yellow (${hlColors})`);
  // Branding: the CHS Technology Pathway logo is the favicon and is in the header, and the build is still one file.
  const icon = await page.locator('link[rel="icon"]').getAttribute('href');
  ok(/^data:image\/png;base64,/.test(icon || ''), 'favicon is the logo, inlined in the page');
  const logo = page.locator('header.top img.logo');
  ok((await logo.getAttribute('alt')) === 'CHS Technology Pathway logo' && (await logo.evaluate((img) => img.complete && img.naturalWidth > 0)), 'header shows the logo');
  ok(require('fs').readdirSync(path.resolve(__dirname, '../dist')).join(',') === 'index.html', 'dist holds only index.html');

  // Layout: the current exercise sits under the Query box, the sidebar holds only the list,
  // the tiles pack several to a row, and the locked KEEP/SKIP card waits below the panels.
  const rect = (sel) => page.locator(sel).first().evaluate((e) => { const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left) }; });
  ok((await page.getByText('New here?').count()) === 0, 'no "New here?" card');
  const editorR = await rect('.editor'), cardR = await rect('#exercise-card'), panelsR = await rect('.panels');
  ok(editorR.bottom < cardR.top && cardR.bottom < panelsR.top, 'exercise card sits between the Query box and the panels');
  ok((await rect('#exercise-card .step.current')).bottom <= 900, 'the current exercise step is visible without scrolling at 1280x900');
  ok((await page.locator('#exercises .ex-list .ex-btn').count()) === 19 && (await page.locator('#exercises .ex-detail').count()) === 0, 'sidebar holds the exercise list only');
  ok((await page.locator('#exercises .ex-btn.done').count()) === 0, 'no exercise button is colored as done at the start');
  ok(!(await page.locator('#exercise-card .narrow-only').isVisible()), '"All exercises" link is hidden on a wide screen');
  ok((await rect('[data-testid="keep-skip-panel"]')).top > (await rect('[data-panel="special"]')).bottom, 'locked KEEP/SKIP card is below the panels');
  ok((await rect('[data-panel="comparison"]')).top === (await rect('[data-panel="math"]')).top, 'Comparison and Math share a row');
  const tableOrder = await page.locator('[data-panel="tables"] .list .row').evaluateAll((rows) => rows.map((r) => (r.classList.contains('off') ? 'off' : 'on')).join(','));
  ok(/^(on,)+off(,off)*$/.test(tableOrder), 'simulated tables first, then the faded not-simulated ones');
  await box.fill('LIST STU ');
  const fieldList = page.locator('[data-panel="fields"] .list').first();
  const tileTops = await fieldList.locator('.row').evaluateAll((rows) => rows.slice(0, 4).map((r) => Math.round(r.getBoundingClientRect().top)));
  ok(new Set(tileTops).size === 1, 'Fields show four tiles to a row at 1280');
  ok(await fieldList.evaluate((e) => e.scrollHeight <= e.clientHeight), 'Fields list needs no inner scrolling');
  await box.fill('');
  await page.locator('.ex-btn', { hasText: 'Pick columns' }).click();
  ok(/^2\. Pick columns/.test(await page.locator('#exercise-card h2').innerText()), 'picking an exercise in the list shows it in the card');
  await page.locator('.ex-btn', { hasText: 'Meet LIST STU' }).click();

  // typed
  await box.fill('LIST STU LN GR BY GR DESC IF GR >= 11');
  await run();
  await page.waitForSelector('.grid');
  const typed = await gridText();
  const typedCount = await page.locator('.grid tbody tr').count();
  await closeDlg();
  ok(await box.inputValue() === 'LIST STU LN GR BY GR DESC IF GR >= 11', 'closing results leaves query unchanged');

  // clicked
  await page.getByRole('button', { name: 'New', exact: true }).click();
  ok((await box.inputValue()) === '', 'New clears the box');
  await chip('commands', 'LIST').click();
  await chip('tables', 'STU').click().catch(async () => { await page.locator('[data-panel="tables"] button:has(.chip-code:text-is("STU"))').first().click(); });
  for (const f of ['LN', 'GR']) await page.locator(`[data-panel="fields"] button:has(.chip-code:text-is("${f}"))`).first().click();
  await chip('sort', 'BY').click();
  await page.locator(`[data-panel="fields"] button:has(.chip-code:text-is("GR"))`).first().click();
  await chip('sort', '^').click();
  await chip('filter', 'IF').click();
  await page.locator(`[data-panel="fields"] button:has(.chip-code:text-is("GR"))`).first().click();
  await chip('comparison', '>=').click();
  await box.press('End');
  await page.keyboard.type('11');
  const built = await box.inputValue();
  console.log('   click-built text:', JSON.stringify(built));
  await run();
  await page.waitForSelector('.grid');
  const clicked = await gridText();
  const clickedCount = await page.locator('.grid tbody tr').count();
  ok(clickedCount === typedCount && typedCount > 0, `typed and clicked row counts match (${typedCount} vs ${clickedCount})`);
  ok(built.trim().replace(/\s+/g, ' ').replace(/\^/, 'DESC') === 'LIST STU LN GR BY GR DESC IF GR >= 11' && clicked === typed, 'typed and clicked grids identical');
  await closeDlg();

  // status line wording
  await box.fill('');
  ok((await page.getByTestId('status-line').innerText()).includes('Enter Command'), 'empty status: Aeries wording "Enter Command"');
  await box.fill('LIST ');
  await box.press('End');
  ok((await page.getByTestId('status-line').innerText()).includes('Enter table code'), 'after command: "Enter table code"');
  await box.fill('LIST STU ');
  await box.press('End');
  const st = await page.getByTestId('status-line').innerText();
  ok(/Enter related table code/.test(st) && /Aeries wording/.test(st), 'after table: related table wording tagged Aeries');

  // not simulated items (math became simulated in Phase 6, so check a Special item that still is not)
  await page.locator('[data-panel="special"] button:has(.chip-code:text-is("BARCODE"))').first().click({ force: true });
  ok(/Not simulated/i.test(await page.locator('.note').innerText()), 'BARCODE shows Not simulated');

  // invalid table + empty result messages
  await box.fill('LIST XYZ');
  await run();
  ok(/Invalid table code/.test(await page.locator('.diags').innerText()), 'Invalid table code message');
  await box.fill('LIST STU LN IF LN = "ZZZZ"');
  await run();
  ok(/does not return any data/.test(await page.locator('.diags').innerText()) && !(await page.locator('.dialog.results').count()), 'zero rows shows message, no dialog');

  // glued token
  await box.fill('LIST STU LN IF GR=12');
  await run();
  ok(/space/i.test(await page.locator('.diags').innerText()), 'glued token diagnostic');

  // Aeries-style headings: field description, code underneath, numbered repeats; LIST STU note
  await box.fill('LIST STU');
  await run();
  await page.waitForSelector('.grid');
  const heads = await page.locator('.grid thead .th-name').allInnerTexts();
  ok(heads.length === 16 && heads[0].trim() === 'School' && heads.slice(-3).map((h) => h.trim()).join(',') === 'LangFlu,StuEmail,Counselor', 'LIST STU heads 16 columns with the Aeries field names, School to Counselor');
  ok((await page.locator('.grid thead .th-code').first().innerText()).trim() === 'SC', 'the field code shows under the heading');
  ok(/every student field/.test(await page.getByTestId('result-note').innerText()), 'LIST STU says Aeries lists every student field');
  await closeDlg();
  // Tier II tables: a four-letter table code, Db Defs headings, and the incident grain of ADS
  await box.fill('LIST STU PGMS STU.ID PGMS.P1 PGMS.P6 IF PGMS.P6 = Y');
  await run();
  await page.waitForSelector('.grid');
  const pgHeads = (await page.locator('.grid thead .th-name').allInnerTexts()).map((h) => h.trim());
  ok(pgHeads.join(',') === 'Student ID,504 Accommodation Plan,Homeless Program', `PGMS heads its columns with the Db Defs descriptions (${pgHeads.join(', ')})`);
  await closeDlg();
  await box.fill('LIST STU GRD MST STU.ID MST.SM GRD.M3 GRD.M6');
  await run();
  await page.waitForSelector('.grid');
  const grHeads = (await page.locator('.grid thead .th-name').allInnerTexts()).map((h) => h.trim());
  ok(grHeads.join(',') === 'Student ID,Semester,Mark3,Mark6', `GRD mark fields are headed Mark3 and Mark6 (${grHeads.join(', ')})`);
  await closeDlg();
  // TOTAL heads the count Total Rcds, first, and the field columns with field codes, as the user's Aeries does
  await box.fill('TOTAL STU GR BY GR');
  await run();
  await page.waitForSelector('.grid');
  const totHeads = (await page.locator('.grid thead .th-name').allInnerTexts()).map((h) => h.trim());
  ok(totHeads.join(',') === 'Total Rcds,GR', `TOTAL shows Total Rcds first and heads fields with codes (${totHeads.join(', ')})`);
  await closeDlg();
  await box.fill('LIST STU ADS DSP STU.ID ADS.DT DSP.DS? IF DSP.DS = SUS');
  await run();
  await page.waitForSelector('.grid');
  ok(/disposition/.test(await page.locator('.dialog.results').innerText()) && /Suspension/.test(await page.locator('.grid tbody').innerText()), 'ADS DSP rows are dispositions, and DSP.DS? describes SUS as Suspension');
  await closeDlg();
  await box.fill('LIST STU SEC STU.SN SEC.SN');
  await run();
  await page.waitForSelector('.grid');
  ok((await page.locator('.grid thead .th-name').allInnerTexts()).map((h) => h.trim()).join(',') === 'Student#,Student#1', 'a repeated heading is numbered');
  ok((await page.getByTestId('result-note').count()) === 0, 'no LIST STU note when fields are chosen');
  await closeDlg();

  // header sort / filter
  await box.fill('LIST STU LN GR');
  await run();
  await page.waitForSelector('.grid');
  const firstBefore = await page.locator('.grid tbody tr').first().innerText();
  await page.locator('.th-sort').first().click();
  await page.locator('.th-sort').first().click();
  const firstDesc = await page.locator('.grid tbody tr').first().innerText();
  ok(firstBefore !== firstDesc, 'header sort changes displayed order');
  await page.locator('[aria-label="Filter Grade"]').click();
  await page.locator('.filter-pop input').fill('12');
  await page.locator('.filter-pop button[type="submit"]').click();
  const cells = await page.locator('.grid tbody tr td:nth-child(2)').allInnerTexts();
  ok(cells.length > 0 && cells.every((c) => c.includes('12')), 'column filter limits displayed rows');
  await page.keyboard.press('Escape');
  if (await page.locator('.dialog.results').count()) await closeDlg();

  // save / load
  await box.fill('LIST STU ID LN');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.locator('.save-form input').fill('mine');
  await page.locator('.save-form button[type="submit"], .save-form button').first().click();
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await page.getByRole('button', { name: 'Load', exact: true }).click();
  await page.locator('.saved-list').getByRole('button', { name: /load/i }).first().click();
  ok((await box.inputValue()) === 'LIST STU ID LN', 'save then load restores text');

  // Phase 3 is locked until exercises 1 to 9 pass
  await box.fill('KEEP STU IF GR = 12');
  await run();
  await page.waitForSelector('.diags:has-text("practice mode")'); ok((await page.locator('[data-testid="filter-banner"]').count()) === 0, 'KEEP is locked before exercises 1 to 9');
  await page.locator('[data-panel="commands"] button:has(.chip-code:text-is("KEEP"))').first().click({ force: true });
  ok(/Finish exercises 1 to 9/.test(await page.locator('.note').innerText()), 'locked KEEP chip explains the unlock');

  // every exercise via example solution
  await page.getByRole('button', { name: /Reset exercise progress/ }).click();
  let guard = 0;
  const seen = new Set();
  while (guard++ < 130) { // 19 exercises, 56 steps: about 76 rounds counting the Next clicks
    const title = await page.locator('.ex-detail h2').innerText();
    const solBtn = page.getByRole('button', { name: 'Show example solution' });
    if (!(await solBtn.count()) && (await page.locator('.question').count())) {
      // A question-only step. Exercise 11 step 2 needs the analysis panel opened first;
      // the others (exercises 13 and 14) are answered directly.
      if (await page.getByTestId('open-analysis').count()) {
        await page.getByTestId('open-analysis').click();
        await page.waitForSelector('[data-testid="analysis-table"]');
        await page.locator('.dialog[aria-labelledby="analysis-title"] .dialog-head button').click();
      }
      const n2 = await page.locator('.question input[type=radio]').count();
      for (let i = 0; i < n2; i++) {
        await page.locator('.question input[type=radio]').nth(i).check();
        await page.getByRole('button', { name: 'Check answer' }).click();
        if (!(await page.locator('.question .try').count())) break;
      }
      seen.add(title);
      continue;
    }
    if (!(await solBtn.count())) {
      const nxt = page.getByRole('button', { name: /^Next:/ });
      if (await nxt.count()) { await nxt.click(); continue; }
      break;
    }
    await solBtn.click();
    const task = await page.locator('.step.current .step-task').innerText();
    await page.getByRole('button', { name: 'Put it in the query box' }).click();
    const cb = page.getByLabel('Include Inactive Students');
    if (/Include Inactive Students ticked/i.test(task) !== (await cb.isChecked())) await cb.setChecked(/Include Inactive Students ticked/i.test(task));
    await run();
    if (await page.locator('.dialog.results').count()) await closeDlg();
    if (await page.locator('.question').count()) {
      // pick each option until correct
      const n = await page.locator('.question input[type=radio]').count();
      for (let i = 0; i < n; i++) {
        await page.locator('.question input[type=radio]').nth(i).check();
        await page.getByRole('button', { name: 'Check answer' }).click();
        if (!(await page.locator('.question .try').count())) break;
      }
    }
    seen.add(title);
  }
  console.log('   exercises completed:', [...seen].join(' | '));
  const doneBadges = await page.locator('.ex-badge', { hasText: 'Done' }).count();
  ok(doneBadges === 19, `exercises marked Done: ${doneBadges} of 19`);
  const doneButtons = await page.locator('#exercises .ex-btn.done').count();
  const fills = await page.locator('#exercises .ex-btn.done').evaluateAll((els) => [...new Set(els.map((el) => getComputedStyle(el).backgroundColor))]);
  ok(doneButtons === 19 && fills.length === 1 && fills[0] !== 'rgba(0, 0, 0, 0)', `finished exercise buttons are colored: ${doneButtons} of 19, fill ${fills.join(', ')}`);

  // Phase 4: the capstone analysis panel
  await page.locator('.ex-btn', { hasText: '90% attendance' }).click();
  ok(/Not a paste-ready Aeries query/.test(await page.getByTestId('sim-label').innerText()), 'capstone is labeled as a simulator exercise');
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await box.fill('LIST STU GRD STU.ID STU.LN STU.FN GRD.PD GRD.CN GRD.M1 IF GRD.M1 = F');
  await run();
  await page.waitForSelector('.grid');
  await closeDlg();
  await page.getByTestId('open-analysis').click();
  await page.waitForSelector('[data-testid="analysis-table"]');
  const sum = await page.getByTestId('analysis-summary').innerText();
  ok(/flagged/.test(sum), 'analysis summary: ' + sum.replace(/\s+/g, ' ').slice(0, 90));
  ok((await page.getByTestId('analysis-warning').count()) === 0, 'no warning when the result is exactly the M1 = F records');
  const tbl = (await page.getByTestId('analysis-table').innerText()).replace(/\s+/g, ' ');
  ok(/n\/a \(0 days enrolled\)/.test(tbl), 'zero-enrolled student shows n/a (0 days enrolled)');
  ok(/90\.0/.test(tbl), 'a student at exactly 90.0 appears');
  const flaggedRows = await page.locator('[data-testid="analysis-table"] tr.flagged').count();
  ok(flaggedRows >= 3, 'at least three students are flagged (' + flaggedRows + ')');
  await page.getByLabel('Show only flagged students').check();
  ok((await page.locator('[data-testid="analysis-table"] tbody tr').count()) === flaggedRows, 'only-flagged filter shows just the flagged rows');
  if (process.env.SHOT_PANEL) await page.screenshot({ path: process.env.SHOT_PANEL });
  const pageText = await page.locator('.dialog[aria-labelledby="analysis-title"]').innerText();
  ok(/AHS\.EN/.test(pageText) && /Analytics/.test(pageText) && /updated nightly/.test(pageText) && /Not a paste-ready/.test(pageText), 'panel carries the AHS, nightly, Analytics and label notes');
  ok(!/does not parse/.test(pageText) && /You can run that query in this lab/.test(pageText), 'panel no longer says the lab cannot run the AHS percentage query');
  await page.locator('.dialog[aria-labelledby="analysis-title"] .dialog-head button').click();
  await box.fill('LIST STU GRD STU.ID STU.LN STU.FN GRD.PD GRD.CN GRD.M1 IF GRD.M1 : D');
  await run();
  await page.waitForSelector('.grid');
  await closeDlg();
  await page.getByTestId('open-analysis').click();
  ok((await page.getByTestId('analysis-warning').count()) === 1, 'panel warns when the last result is not the F records');
  ok((await page.getByTestId('analysis-table').count()) === 0 && /No students are flagged/.test(await page.getByTestId('analysis-warning').innerText()), 'and shows no table and no flags for it');
  const panelSource = () => page.getByTestId('analysis-source').innerText();
  const closePanel = () => page.locator('.dialog[aria-labelledby="analysis-title"] .dialog-head button').click();
  ok(/Reading the result of:\s*LIST STU GRD .* IF GRD\.M1 : D/.test(await panelSource()) && /Include Inactive (on|off)/.test(await panelSource()), 'panel names the query its result came from and the settings it ran with');
  ok((await page.getByTestId('analysis-stale').count()) === 0 && (await page.getByTestId('analysis-settings-changed').count()) === 0, 'and has no stale or changed-settings note right after that query');
  await closePanel();
  // A query with an error afterwards leaves the D result in the panel, and the panel says so.
  await box.fill('LIST STU GRD STU.LN GRD.XX');
  await run();
  await page.waitForSelector('.diag.error');
  await page.getByTestId('open-analysis').click();
  ok(/GRD\.M1 : D/.test(await panelSource()) && (await page.getByTestId('analysis-stale').count()) === 1, 'after a query with an error the panel still names the earlier query and says it is not the latest');
  await closePanel();
  const inactiveBox = page.getByLabel('Include Inactive Students');
  const wasInactive = await inactiveBox.isChecked();
  await inactiveBox.setChecked(!wasInactive);
  await page.getByTestId('open-analysis').click();
  ok(/Include Inactive has changed/.test(await page.getByTestId('analysis-settings-changed').innerText()), 'panel says when Include Inactive has changed since its query ran');
  await closePanel();
  await inactiveBox.setChecked(wasInactive);

  // Phase 3: KEEP and SKIP practice mode (unlocked now)
  const rowsOf = async () => page.locator('.grid tbody tr').count();
  await page.getByRole('button', { name: 'New', exact: true }).click();
  ok(/Type\s+KEEP STU IF/.test((await page.getByTestId('keep-skip-panel').innerText()).replace(/\s+/g, ' ')), 'mode panel unlocked');
  ok((await rect('[data-testid="keep-skip-panel"]')).bottom < (await rect('.panels')).top, 'unlocked KEEP/SKIP card moves above the panels');
  await page.locator('[data-panel="commands"] button:has(.chip-code:text-is("KEEP"))').first().click();
  ok((await box.inputValue()).startsWith('KEEP'), 'KEEP chip inserts the command');
  await box.fill('KEEP STU IF GR = 12');
  await run();
  await page.waitForSelector('.grid');
  ok(/KEEP added/.test(await page.getByTestId('preview-note').innerText()), 'KEEP run previews the kept students');
  const keptRows = await rowsOf();
  await closeDlg();
  const banner = page.getByTestId('filter-banner');
  ok(/kept/.test(await banner.innerText()) && /1 KEEP\/SKIP filter/.test(await banner.innerText()), 'banner says students are being kept');
  await box.fill('LIST STU LN GR');
  await run();
  await page.waitForSelector('.grid');
  ok((await rowsOf()) === keptRows, 'a later LIST sees only the kept students (' + keptRows + ')');
  const grs = await page.locator('.grid tbody tr td:nth-child(2)').allInnerTexts();
  ok(grs.every((g) => g === '12'), 'every listed student is in grade 12');
  await closeDlg();
  await page.getByRole('button', { name: 'Reference', exact: true }).click();
  ok(await banner.isVisible(), 'banner stays visible on the Reference tab');
  await page.getByRole('button', { name: 'Practice', exact: true }).click();
  await box.fill('SKIP STU IF CU = 0');
  await run();
  await page.waitForSelector('.grid');
  ok(/SKIP added/.test(await page.getByTestId('preview-note').innerText()), 'SKIP run previews the excluded students');
  await closeDlg();
  ok(/kept and skipped/.test(await banner.innerText()), 'banner says kept and skipped');
  const hist = await page.getByTestId('filter-history').locator('li').allInnerTexts();
  ok(hist.length === 2 && /^Kept/.test(hist[0]) && /^Skipped/.test(hist[1]), 'history is oldest first: ' + hist.join(' | '));
  await page.getByRole('button', { name: 'Undo Last KEEP/SKIP' }).click();
  ok((await page.getByTestId('filter-history').locator('li').count()) === 1, 'undo removes only the newest filter');
  await box.fill('LIST STU LN GR IF GR = 12');
  await run();
  await page.waitForSelector('.grid');
  await page.getByRole('button', { name: 'Keep Students' }).click();
  ok(/Kept from results/.test((await page.getByTestId('filter-history').innerText())), 'Keep Students adds "Kept from results"');
  await page.getByRole('button', { name: 'New', exact: true }).click();
  ok((await box.inputValue()) === '' && (await banner.isVisible()), 'New clears the editor and leaves the filters');
  await page.getByRole('button', { name: 'Reset', exact: true }).first().click();
  ok((await page.locator('[data-testid="filter-banner"]').count()) === 0, 'Reset clears every filter and the banner');
  await box.fill('LIST STU ID');
  await run();
  await page.waitForSelector('.grid');
  ok((await rowsOf()) === 73, 'after Reset every active student is back (73)');
  await closeDlg();

  // Phase 2: two-table queries typed and clicked
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await box.fill('LIST STU GRD STU.LN STU.GR GRD.PD GRD.M1 IF GRD.M1 = F');
  await run();
  await page.waitForSelector('.grid');
  const jt = await page.getByTestId('join-info').innerText();
  ok(/grade record/.test(jt) && /students?/.test(jt), 'join info shows records and students: ' + jt.replace(/\s+/g, ' '));
  const joinTyped = await gridText();
  await closeDlg();
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await chip('commands', 'LIST').click();
  await page.locator('[data-panel="tables"] button:has(.chip-code:text-is("STU"))').first().click();
  await page.locator('[data-panel="tables"] button:has(.chip-code:text-is("GRD"))').first().click();
  const fieldBtn = (t, c) => page.locator('[data-panel="fields"] button:has(.chip-code:text-is("' + c + '"))').nth(t);
  await page.locator('[data-panel="fields"] .row', { hasText: 'Last Name' }).first().click();
  await page.locator('[data-panel="fields"] .row', { hasText: 'Grade' }).first().click();
  await page.locator('[data-panel="fields"] .row', { hasText: 'Period' }).first().click();
  await page.locator('[data-panel="fields"] .row', { hasText: 'Mark1' }).first().click();
  await chip('filter', 'IF').click();
  await page.locator('[data-panel="fields"] .row', { hasText: 'Mark1' }).first().click();
  await chip('comparison', '=').click();
  await box.press('End');
  await page.keyboard.type('F');
  const joinBuilt = await box.inputValue();
  console.log('   click-built join text:', JSON.stringify(joinBuilt));
  ok(joinBuilt.trim() === 'LIST STU GRD STU.LN STU.GR GRD.PD GRD.M1 IF GRD.M1 = F', 'click-built two-table text is qualified and in order');
  await run();
  await page.waitForSelector('.grid');
  ok((await gridText()) === joinTyped, 'typed and clicked two-table grids identical');
  await closeDlg();
  await box.fill('LIST STU GRD LN');
  await run();
  ok(/needs its table in front/.test(await page.locator('.diags').innerText()), 'unqualified field message');
  await box.fill('LIST GRD STU STU.LN');
  await run();
  ok(/Start the table path with STU/.test(await page.locator('.diags').innerText()), 'table order message');
  await box.fill('LIST STU ATT STU.LN ATT.DT ATT.AL IF ATT.DT = 11/16/2026 AND ATT.AL = U');
  await run();
  await page.waitForSelector('.grid');
  ok(/U = Unexcused/.test(await page.getByTestId('legend').innerText()), 'result legend explains codes');
  await closeDlg();

  // keyboard: Ctrl+Enter
  await box.fill('LIST STU LN');
  await box.focus();
  await page.keyboard.press('Control+Enter');
  ok(await page.locator('.dialog.results').count() === 1, 'Ctrl+Enter runs');
  await closeDlg();

  // reference tab
  await page.getByRole('button', { name: 'Reference', exact: true }).click();
  ok(await page.locator('a[href^="https://support.aeries.com"]').count() >= 10, 'source URLs present');
  const refText = (await page.locator('.reference').innerText()).replace(/\s+/g, ' ');
  ok(!/\\u[0-9a-f]{4}/i.test(refText), 'Reference shows no raw \\u escape codes');
  ok(/Tables other than [^.]*\bCON\b[^.]*\bTST\b[^.]*\bFLG\b/.test(refText) && !/DIS, ADS, DSP, FLG/.test(refText), 'Not simulated list counts CON, TST and FLG as simulated');
  ok(/Load \(QRY Read\), Save \(QRY Update\)/.test(refText) && /COL \(Colleges\)/.test(refText) && /STU\.RC1 \(Race1\)/.test(refText), 'Reference lists button permissions and the not-simulated tables and fields');
  await page.getByRole('button', { name: 'Practice', exact: true }).click();
  await box.fill('LIST COL ID NM');
  await run();
  ok(/Table COL \(Colleges\) is not simulated/.test(await page.locator('.diags').innerText()), 'a real table the lab lacks says not simulated, not Invalid table code');
  await box.fill('LIST STU ID FN LN RC1 BY RC1');
  await run();
  ok(/RC1 is an Aeries field that this lab does not simulate/.test(await page.locator('.diags').innerText()), 'a real field the lab lacks says not simulated');
  await page.getByRole('button', { name: 'Reference', exact: true }).click();

  // narrow viewport
  await page.setViewportSize({ width: 375, height: 800 });
  await page.getByRole('button', { name: 'Practice', exact: true }).click();
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  ok(sw <= 376, `no horizontal page scroll at 375px (scrollWidth ${sw})`);
  const allEx = page.locator('#exercise-card .narrow-only');
  ok(await allEx.isVisible(), '"All exercises" link shows on a phone');
  await allEx.click();
  ok(await page.evaluate(() => document.activeElement?.id === 'exercises'), 'and it moves focus to the exercise list');
  await page.getByRole('button', { name: 'Reference', exact: true }).click();
  const sw2 = await page.evaluate(() => document.documentElement.scrollWidth);
  ok(sw2 <= 376, `no horizontal page scroll on Reference at 375px (scrollWidth ${sw2})`);

  // guide tab (the manual). Its links are also named Practice and Reference, so tab clicks are scoped to the tab bar.
  await page.locator('nav.tabs').getByRole('button', { name: 'Guide', exact: true }).click();
  const guideText = (await page.locator('.guide').innerText()).replace(/\s+/g, ' ');
  ok(/How to use this lab/.test(guideText) && /Total Rcds/.test(guideText) && /Simulator-assumed/.test(guideText) && /Not Contains/.test(guideText), 'Guide tab shows the manual and its quick reference');
  ok(!/\\u[0-9a-f]{4}/i.test(guideText), 'Guide shows no raw \\u escape codes');
  const sw3 = await page.evaluate(() => document.documentElement.scrollWidth);
  ok(sw3 <= 376, `no horizontal page scroll on Guide at 375px (scrollWidth ${sw3})`);
  await page.locator('.guide').getByRole('button', { name: 'Reference', exact: true }).click();
  ok(await page.locator('#field-search').isVisible(), 'the Guide\'s Reference link opens the Reference page');

  await page.screenshot({ path: process.env.SHOT || '/tmp/ref.png' });
  ok(errors.length === 0, 'no console/page errors ' + errors.join(' ; '));
  await browser.close();
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
  process.exit(fails ? 1 : 0);
})();
