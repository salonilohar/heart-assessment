# The HEART Framework — Assessment Platform

A self-contained, free-to-run web assessment implementing the 100-item HEART
Framework (Head, Emotional, Action, Reflective, Transcendent intelligences).

No paid services are used anywhere: hosting is free (GitHub Pages), storage
is free (a Google Sheet), and the app itself is plain HTML/CSS/JS — no
build step, no framework, no server to maintain.

---

## 1. How the pieces fit together

```
index.html      → Landing page: instructions + name/email intake form
test.html       → The 100-question assessment, with a live countdown timer
report.html     → The final scored report dashboard, with charts

css/styles.css  → All visual design (colors, fonts, layout) in one file

js/
  scoring-engine.js     → Pure scoring math (no page/DOM knowledge at all)
  timer.js               → Countdown timer logic
  test-controller.js     → Tracks which question you're on + your answers
  report-renderer.js     → Turns a scored result into report content
  sheets-submit.js        → Sends the finished result to your Google Sheet

data/
  questions.json          → ALL 100 QUESTIONS. Edit this to change content.
  scoring-config.json      → Weights, max scores, bands, timer length, validity pairs.
  report-text.json         → Every sentence of interpretation text in the report.

apps-script/
  Code.gs                  → Paste this into Google Apps Script (the "backend").
```

**The golden rule:** if you want to change *what the assessment says or how
it scores*, you should only ever need to edit files inside `data/`. You
should not need to touch anything in `js/` or the `.html` files for normal
content changes.

---

## 2. How to edit things yourself (no AI needed)

### Change a question's wording or options
Open `data/questions.json` in any text editor. Find the question by its
`id` (e.g. `"H-07"`). Each question looks like this:

```json
{
  "id": "H-07",
  "section": "H",
  "format": "MCQ",
  "stem": "The question text goes here",
  "options": [
    { "letter": "A", "text": "Option A text", "points": 0 },
    { "letter": "B", "text": "Option B text", "points": 1 }
  ],
  "responseType": "mcq",
  "maxPoints": 1
}
```

- To reword the question: edit `"stem"`.
- To reword an option: edit its `"text"`.
- To change which answer is "correct" or how many points an option is
  worth: edit that option's `"points"` value.
- **Important:** if you change how many points an option can be worth, the
  section's `maxRaw` in `scoring-config.json` may need updating too (see
  below) — otherwise section percentages will be slightly off.

Likert-scale questions (`"responseType": "likert5"`) don't have an
`options` array — they always use the same 5-point scale, defined once in
`scoring-config.json` under `"likertScale"`.

### Change scoring weights or the timer
Open `data/scoring-config.json`.

- To change how long the test takes: edit `"timerMinutes"`.
- To change how much a section counts toward the final score: edit that
  section's `"weight"` (all five weights must add up to exactly `1.0`).
- To change the score bands (e.g. what counts as "Proficient"): edit the
  `"interpretationBands"` array.
- To change which paired questions get cross-checked for consistency:
  edit the `"_validityPairs"` array.

### Change the report's wording
Open `data/report-text.json`. Every headline and paragraph in the final
report lives here, organized by section and score band. For example, to
change what someone sees if they score "Advanced" on the Head section,
edit `reportText.sections.H.Advanced`.

---

## 3. Setting up your free database (Google Sheets)

The app needs somewhere to store finished results. We use a Google Sheet,
written to through a small Google Apps Script "web app" — this is a
well-known, completely free pattern that needs no credit card and no
external account beyond your existing Google login.

**One-time setup (about 5 minutes):**

1. Go to [sheets.google.com](https://sheets.google.com) and create a new,
   blank spreadsheet. Name it something like "HEART Assessment Results".
2. In the Sheet, click **Extensions → Apps Script**.
3. Delete any code that's already there, and paste in the entire contents
   of `apps-script/Code.gs` from this project.
4. Click the **Deploy** button (top right) → **New deployment**.
5. Click the gear icon next to "Select type" and choose **Web app**.
6. Set "Execute as" to **Me**, and "Who has access" to **Anyone**.
7. Click **Deploy**. Google will ask you to authorize the script — this is
   normal since it's your own script accessing your own Sheet.
8. Copy the **Web app URL** it gives you (it ends in `/exec`).
9. Open `js/sheets-submit.js` in this project and paste that URL in,
   replacing the placeholder text in the `APPS_SCRIPT_URL` variable at
   the top of the file.

That's it. From now on, every completed assessment automatically appends
a new row to your Sheet with the test-taker's name, email, all five
section scores and bands, the composite score, validity flags, and their
full raw answers (as a JSON string, in case you ever need to audit an
individual response).

If you ever need to redeploy after editing `Code.gs` (e.g. to add a new
column), use **Deploy → Manage deployments → Edit (pencil icon) → New
version → Deploy**. Simply saving the script is not enough to update a
live deployment.

---

## 4. Hosting it for free (GitHub Pages)

1. Create a free GitHub account if you don't have one.
2. Create a new repository (e.g. `heart-assessment`).
3. Upload every file and folder in this project to that repository
   (drag-and-drop works fine via GitHub's web interface, or use `git push`
   if you're comfortable with it).
4. In the repository, go to **Settings → Pages**.
5. Under "Source", choose the `main` branch and `/ (root)` folder, then
   save.
6. GitHub will give you a live URL after a minute or two, typically:
   `https://your-username.github.io/heart-assessment/`

Share that link with test-takers. No server, no cost, no maintenance.

---

## 5. A note on a known inconsistency in the source document

The original HEART Framework document's summary table (Table 1) states
slightly different maximum raw scores for the Emotional (E) and
Reflective (R) sections than what the actual 100 written items add up to.
This platform's scoring math is derived from the **actual items**, not
the summary table, and has been verified with automated tests (perfect
score → exactly 100; every section's max raw score matches the sum of its
items' maximum points). If asked, you can explain that the scoring engine
computes everything from the real item bank rather than trusting a
summary table that didn't quite match it.

---

## 6. Testing changes before sharing them

Because the scoring logic lives in a pure, dependency-free file
(`js/scoring-engine.js`), you can sanity-check any edit to `questions.json`
or `scoring-config.json` without opening a browser at all, using Node.js:

```bash
node -e "
const fs = require('fs');
const ScoringEngine = require('./js/scoring-engine.js');
const questions = JSON.parse(fs.readFileSync('data/questions.json'));
const config = JSON.parse(fs.readFileSync('data/scoring-config.json'));

// Simulate someone answering everything with the best possible answer
const answers = {};
questions.forEach(q => {
  if (q.responseType === 'likert5') answers[q.id] = 5;
  else answers[q.id] = q.options.reduce((a,b) => a.points > b.points ? a : b).letter;
});

const result = ScoringEngine.scoreAttempt(questions, answers, config);
console.log(result.sectionStandardized, result.composite, result.compositeBand);
"
```

A correct configuration should print `composite: 100` and
`compositeBand: 'Transformational'` for this "perfect answers" test.
If it doesn't, something in your edit to `questions.json` or
`scoring-config.json` doesn't add up — check that maxRaw values match the
sum of maxPoints for each section's items.
