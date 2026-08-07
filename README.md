# DUE30072 Workplace Meetings — Formative Quiz

A mobile-first, 15-question multiple-choice quiz for **DUE30072 Technical
English 2, Unit 2.0: Meeting**, built as a static site + two Netlify
Functions. It doubles as an attendance system: a successful submission is
saved as an attendance record that the lecturer can export as CSV.

- **Course:** DUE30072 Technical English 2
- **Session:** Session I: 2026/2027
- **Unit:** Unit 2.0: Meeting
- **Lecturer:** Madam Elnie Binti Henry Yapolai
- **Deadline:** Saturday, 8 August 2026, 17:00 Malaysia Time (UTC+8)

---

## 1. Project overview

The app walks a student through:

`Full details screen → Instructions screen → Q1–Q15 (one per screen) → Submission processing → Results → Review answers`

Key rules it enforces:

- One overall **5-minute timer** (not per-question).
- The quiz **deadline is checked using the server clock**, never the
  student's device clock.
- **Delayed feedback only** — no correct/incorrect indication until after
  submission.
- The **score, attempt number, and Official/Retry status are always
  calculated on the server** (`submit-quiz` function), never trusted from
  the browser.
- The **first successful submission** per Registration Number is
  `Official` attendance; anything after that is a `Retry` (does not add
  extra attendance).

## 2. File structure

```
/
├── index.html                    All screens (single page, no framework)
├── style.css                     Visual style (navy/teal/grey per spec)
├── script.js                     Screen flow, timer, localStorage recovery
├── questions.js                  The 15 approved questions + answer key
├── netlify.toml                  Netlify build/cache configuration
├── package.json                  Dependency: @netlify/blobs
├── README.md                     This file
└── netlify/
    └── functions/
        ├── quiz-status.js        Server-time / deadline check
        └── submit-quiz.js        Validates, scores, saves attendance
```

## 3. Local testing instructions

You need the [Netlify CLI](https://docs.netlify.com/cli/get-started/) to
run the serverless Functions and Blobs storage locally (opening
`index.html` directly in a browser will NOT run the functions).

```bash
npm install
npm install -g netlify-cli   # if you don't already have it
netlify dev
```

This starts a local server (usually `http://localhost:8888`) with
`quiz-status` and `submit-quiz` both working, backed by a local Blobs
emulator. Test on your phone by opening the same URL on your phone while
it's on the same Wi-Fi, using the "Local:" vs "On Your Network:" address
Netlify CLI prints.

## 4. Netlify deployment instructions

**Option A — GitHub connected to Netlify (recommended):**

1. Push this folder to a new GitHub repository.
2. In Netlify: **Add new site → Import an existing project → GitHub** →
   select the repository.
3. Build settings: leave the build command as-is (there is no real build
   step; `netlify.toml` already sets `publish = "."` and
   `functions = "netlify/functions"`). Click **Deploy**.

**Option B — Drag-and-drop:**

1. Zip (or select) the whole project folder.
2. In Netlify: **Add new site → Deploy manually** → drag the folder in.
3. Netlify Functions and `netlify.toml` are picked up automatically as
   long as the folder structure above is preserved.

After the first deploy, open **Site configuration → Environment
variables** if you need to set any of the variables below, then
**Deploys → Trigger deploy** to apply them.

## 5. Required environment variables

None are strictly required — Netlify automatically provides Blobs access
and the `URL` / `DEPLOY_URL` variables that `submit-quiz.js` uses to
forward records to Netlify Forms. You do not need to create an API key or
secret for this project to work.

If you later add authentication for an admin page, put any secret in
**Site configuration → Environment variables**, never in the source code.

## 6. How the deadline is configured

The deadline lives in **one place**: `QUIZ_META.deadlineISO` in
`questions.js` (currently `2026-08-08T17:00:00+08:00`). Both the browser
and the `quiz-status` / `submit-quiz` functions read this same value, so
there's nothing to keep in sync manually.

To change the deadline for a future run, edit that one line and redeploy.

## 7. How attendance is stored

Every successful submission is saved in **two places**:

1. **Netlify Blobs** (store name `"attendance"`) — the source of truth.
   - `index/{REGISTRATION_NUMBER}` — a small record: how many attempts
     this student has made, and whether an Official attempt already
     exists. Read before every submission to decide the next attempt
     number and Official/Retry status.
   - `records/{REGISTRATION_NUMBER}/{attemptNumber}` — the full saved
     attendance record for that attempt.
   - `submission-id/{REGISTRATION_NUMBER}/{clientSubmissionId}` — used
     only to make "Retry Submission" safe (see section 9).
2. **Netlify Forms** — the same record is also forwarded (server-side) to
   a hidden form named `quiz-attendance` declared in `index.html`. This
   gives the lecturer a ready-made dashboard: **Site configuration →
   Forms → quiz-attendance**, with a built-in **CSV export** button and
   basic sorting/filtering in the table view — no custom admin page
   needed.

Blobs is authoritative for duplicate detection because it can be *read*
from inside a function before deciding attempt number/status; Netlify
Forms submissions are write-only from a function's point of view, so they
are used purely as the lecturer's export surface.

## 8. How duplicate attempts are detected

Registration Number is the student identifier. On every submission,
`submit-quiz.js`:

1. Looks up `index/{REGISTRATION_NUMBER}` in Blobs.
2. If no Official attempt has been recorded yet → this submission is
   `Official`, `attemptNumber: 1`.
3. If an Official attempt already exists → this submission is `Retry`,
   `attemptNumber` = however many attempts came before, +1.
4. Saves the new record and updates the index.

This does not depend on browser `localStorage` at all — a student
retrying on a different device or after clearing their browser data will
still be correctly marked as a Retry.

## 9. Safe retry on network failure

If a submission fails to reach the server (or the response never comes
back), the browser keeps the completed answers and score locally and
shows **Retry Submission**. That retry resends the *exact same* request,
including a `clientSubmissionId` generated once when the student clicked
**Start Quiz**. If the server already saved a record for that
`clientSubmissionId` (e.g. the first request actually succeeded but the
reply was lost), it returns the same saved result instead of creating a
second attendance record.

## 10. How to view attendance records

Go to your Netlify site dashboard → **Site configuration → Forms**.
Every successful submission appears there as a `quiz-attendance` entry,
one row per attempt, including retries (so you can see all attempts, not
just the official ones).

## 11. How to export attendance records as CSV

In the same **Forms** section, open the `quiz-attendance` form and use
the **Export as CSV** option in the Netlify UI. The CSV includes:
Class, Registration Number, Full Name, Submission Time, Attendance
Record, Attempt Number, Score, Percentage, Submission Method (plus a few
extra fields such as Quiz Start Time and Time Used).

## 12. How to sort and filter the CSV by class

Once exported, open the CSV in Excel, Google Sheets, or Numbers and use
its built-in **Sort/Filter** on the `class` column (or any other column,
e.g. `attendanceRecord` to separate Official from Retry rows).

## 13. How to change the questions

Edit `questions.js`. Each question is one object in the `QUIZ_QUESTIONS`
array:

```js
{
  id: 1,                       // keep IDs 1–15, don't renumber existing ones
  question: "…",
  options: { A: "…", B: "…", C: "…", D: "…" },
  correctAnswer: "B",           // must be "A", "B", "C" or "D"
  explanation: "…",
  bloomLevel: "Remembering"
}
```

Both the browser and `submit-quiz.js` load this same file, so editing it
here updates the question text, the displayed options, the marking key,
and the review-screen explanations all at once. Redeploy after editing.

## 14. How to change the class options

Edit the `CLASS_OPTIONS` array at the bottom of `questions.js`. The
dropdown on the first screen and the server-side validation both read
this same list automatically.

## 15. Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| "Could not verify the quiz deadline" on Welcome Screen 2 | The `quiz-status` function isn't reachable — check the Netlify deploy log for function errors, or that you're testing via `netlify dev`, not opening `index.html` as a local file. |
| Submission always fails | Check **Functions** logs in the Netlify dashboard for `submit-quiz`; a `MissingBlobsEnvironmentError` there means Blobs isn't available in that environment — this should not happen on a real Netlify deploy, only if running the function completely outside Netlify/`netlify dev`. |
| Attendance not showing in Forms | Confirm the hidden `quiz-attendance` form in `index.html` was present in the deployed HTML at build time — Netlify only detects forms in static HTML it can see at deploy time. Re-deploy if you changed the form's fields. |
| Timer resets after refresh | Check that `localStorage` is enabled in the student's browser (private/incognito modes sometimes clear it between reloads — this is a browser limitation, not a bug in the app). |
| Same student always marked Retry, even on their first real attempt | This usually means Blobs storage is being reset between deploys accidentally, or the registration number was typed slightly differently before (extra spaces/case) — the app normalises this automatically, but double-check the actual stored value in Blobs if unsure. |

## 16. Limitations of the selected attendance-storage method

- **Netlify Blobs** persists per Netlify *site* rather than existing as a
  standalone external database. If you delete and recreate the site
  entirely (not just redeploy), the Blobs store is deleted along with it.
  Ordinary redeploys, edits, and new deploys do **not** clear it.
- Netlify Forms has a monthly submission limit on some pricing plans;
  each attempt (Official or Retry) is one submission. For a normal class
  size this is unlikely to be an issue, but it's worth knowing if
  planning many retries across many students.
- The duplicate-detection index (`index/{REGISTRATION_NUMBER}`) trusts
  whatever Registration Number the student types. There's no login
  system, so a student could in theory type a different registration
  number to appear as a "first" attempt again — this is a reasonable
  trade-off for a formative, low-stakes quiz without a full authentication
  system. If stronger identity verification is needed later, this would
  be the place to add it (e.g. checking against an enrolled-student list).

---

**Sample attendance record (as saved / exported):**

```json
{
  "fullName": "Ali bin Ahmad",
  "registrationNumber": "2024123456",
  "class": "DKM3A (Monday)",
  "score": 13,
  "percentage": 87,
  "quizStartTime": "2026-08-08T08:40:00.000Z",
  "submissionTime": "2026-08-08T08:44:32.000Z",
  "submissionTimeDisplay": "8 August 2026, 16:44:32 Malaysia Time",
  "timeUsed": "04:32",
  "submissionMethod": "Manual",
  "attemptNumber": 1,
  "attendanceStatus": "Present",
  "attendanceRecord": "Official",
  "quizTitle": "Workplace Meetings: Formative Quiz",
  "session": "Session I: 2026/2027",
  "unit": "Unit 2.0: Meeting"
}
```

**Sample exported CSV structure (columns from Netlify Forms export):**

```
fullName,registrationNumber,class,score,percentage,quizStartTime,submissionTime,submissionTimeDisplay,timeUsed,submissionMethod,attemptNumber,attendanceStatus,attendanceRecord,quizTitle,session,unit
Ali bin Ahmad,2024123456,DKM3A (Monday),13,87,2026-08-08T08:40:00.000Z,2026-08-08T08:44:32.000Z,"8 August 2026, 16:44:32 Malaysia Time",04:32,Manual,1,Present,Official,Workplace Meetings: Formative Quiz,Session I: 2026/2027,Unit 2.0: Meeting
Ali bin Ahmad,2024123456,DKM3A (Monday),10,67,2026-08-08T09:10:00.000Z,2026-08-08T09:14:50.000Z,"8 August 2026, 17:14:50 Malaysia Time",04:50,Manual,2,Present,Retry,Workplace Meetings: Formative Quiz,Session I: 2026/2027,Unit 2.0: Meeting
```

**Duplicate-attempt method, in one paragraph:** Registration Number
identifies the student. Netlify Blobs keeps a per-student index of how
many attempts exist and whether one is already Official; every submission
reads this index first (server-side, never trusting the browser), decides
Official vs Retry and the attempt number, then writes the updated index
and the full record. The same verified record is also forwarded to
Netlify Forms purely so the lecturer has a point-and-click CSV export.
