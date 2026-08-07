/**
 * netlify/functions/submit-quiz.js
 *
 * This is the ONLY place the quiz is officially scored and the ONLY place
 * attendance is recorded. The browser never decides the score, the
 * attempt number, or whether a submission is "Official" or "Retry" —
 * it only sends raw answers, and this function verifies everything.
 *
 * Storage strategy (see README.md "How attendance is stored" for details):
 *  1. Netlify Blobs is the source of truth. We keep, per registration
 *     number, a small index (how many attempts, whether an Official
 *     attempt already exists) plus one full record per attempt. Blobs
 *     supports fast reads before every submission, which lets us detect
 *     duplicates reliably from inside a function — Netlify Forms alone
 *     cannot be queried like this.
 *  2. We ALSO forward every successful record to Netlify Forms (the
 *     hidden "quiz-attendance" form declared in index.html). Netlify
 *     Forms gives the lecturer a ready-made dashboard with a CSV export
 *     button, so nobody has to build a custom admin page.
 *  Both stores end up with the same data; Blobs is authoritative for
 *  duplicate/attempt logic, Forms is the lecturer-facing export.
 */

const { getStore } = require("@netlify/blobs");
const { QUIZ_QUESTIONS, QUIZ_META, CLASS_OPTIONS } = require("../../questions.js");

const MIN_MINUTES_TO_START = 5;
const VALID_LETTERS = ["A", "B", "C", "D"];

// On most Netlify deploys, getStore("attendance") works with zero config —
// Netlify auto-injects the connection details into every function. Some
// project setups (e.g. sites created through certain deploy agents/CI
// paths) don't get that auto-injection, which throws
// MissingBlobsEnvironmentError. As a fallback, if NETLIFY_SITE_ID and
// NETLIFY_BLOBS_TOKEN are set as environment variables (Site configuration
// > Environment variables), we connect manually with those instead.
function getAttendanceStore() {
  try {
    return getStore("attendance");
  } catch (err) {
    if (err && err.name === "MissingBlobsEnvironmentError" &&
        process.env.NETLIFY_SITE_ID && process.env.NETLIFY_BLOBS_TOKEN) {
      return getStore({
        name: "attendance",
        siteID: process.env.NETLIFY_SITE_ID,
        token: process.env.NETLIFY_BLOBS_TOKEN
      });
    }
    throw err;
  }
}

function jsonResponse(statusCode, payload) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store, no-cache, must-revalidate"
    },
    body: JSON.stringify(payload)
  };
}

function sanitizeText(value) {
  if (typeof value !== "string") return "";
  return value.trim().replace(/\s+/g, " ").slice(0, 200);
}

// Build a safe key for Blobs. Registration numbers can contain characters
// that are awkward in keys, so we normalise to a conservative set.
function safeKeyPart(value) {
  return String(value).trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "_");
}

function formatMalaysiaTime(date) {
  return (
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kuala_Lumpur",
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    }).format(date) + " Malaysia Time"
  );
}

function formatTimeUsed(seconds) {
  const s = Math.max(0, Math.round(seconds));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

// Forward the saved record to Netlify Forms so it shows up in the
// Netlify dashboard (Site configuration > Forms) with CSV export.
async function forwardToNetlifyForms(record) {
  const siteURL = process.env.URL || process.env.DEPLOY_URL;
  if (!siteURL) return; // local dev without `netlify dev` — skip silently

  const body = new URLSearchParams({
    "form-name": "quiz-attendance",
    ...Object.fromEntries(
      Object.entries(record).map(([k, v]) => [k, String(v)])
    )
  });

  try {
    await fetch(siteURL + "/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString()
    });
  } catch (err) {
    // Non-fatal: Blobs record already saved and is authoritative.
    console.error("Netlify Forms forward failed:", err);
  }
}

exports.handler = async function handler(event) {
  if (event.httpMethod !== "POST") {
    return jsonResponse(405, { error: "Method not allowed." });
  }

  let payload;
  try {
    payload = JSON.parse(event.body || "{}");
  } catch {
    return jsonResponse(400, { error: "Invalid request body." });
  }

  const fullName = sanitizeText(payload.fullName);
  const registrationNumber = sanitizeText(payload.registrationNumber);
  const studentClass = sanitizeText(payload.class);
  const answers = payload.answers && typeof payload.answers === "object" ? payload.answers : {};
  const quizStartTimeISO = payload.quizStartTime;
  const submissionMethodRaw = payload.submissionMethod === "Auto-submitted" ? "Auto-submitted" : "Manual";
  // Generated once in the browser when Start Quiz is clicked, and re-sent
  // unchanged on every retry of the SAME attempt. Lets us recognise "this
  // is the same submission being retried" instead of counting it as a
  // brand-new attempt if the first request actually reached the server
  // but the response was lost on the way back to the browser.
  const clientSubmissionId = sanitizeText(payload.clientSubmissionId).slice(0, 100);

  // ---- 1. Basic field validation ----
  if (!fullName) return jsonResponse(400, { error: "Full Name is required." });
  if (!registrationNumber) return jsonResponse(400, { error: "Registration Number is required." });
  if (!CLASS_OPTIONS.includes(studentClass)) {
    return jsonResponse(400, { error: "Class must match one of the approved options." });
  }
  if (!quizStartTimeISO || isNaN(new Date(quizStartTimeISO).getTime())) {
    return jsonResponse(400, { error: "Quiz start time is missing or invalid." });
  }

  // ---- 2. Deadline validation (server clock only) ----
  const now = new Date();
  const deadline = new Date(QUIZ_META.deadlineISO);
  const quizStartTime = new Date(quizStartTimeISO);

  const latestPermittedStart = new Date(deadline.getTime() - MIN_MINUTES_TO_START * 60000);
  if (quizStartTime.getTime() > latestPermittedStart.getTime()) {
    return jsonResponse(403, {
      error: "This attempt started after the latest permitted start time. The submission deadline has passed."
    });
  }
  // (We do not reject purely because "now" is after the deadline — a
  // validly-started attempt is allowed to finish. This matches spec
  // section 5: "A student who validly started the quiz at least five
  // minutes before the deadline may complete that approved attempt.")

  // ---- 3. Validate + score answers against the server's own answer key ----
  const validIds = new Set(QUIZ_QUESTIONS.map((q) => q.id));
  let score = 0;
  const feedback = [];

  for (const q of QUIZ_QUESTIONS) {
    const rawAnswer = answers[String(q.id)];
    const studentAnswer = VALID_LETTERS.includes(rawAnswer) ? rawAnswer : null;
    const isCorrect = studentAnswer === q.correctAnswer;
    if (isCorrect) score += 1;

    feedback.push({
      id: q.id,
      question: q.question,
      options: q.options,
      studentAnswer,
      correctAnswer: q.correctAnswer,
      isCorrect,
      explanation: q.explanation
    });
  }
  // Reject stray answer keys that don't correspond to real questions
  // (defensive — doesn't affect scoring, just confirms clean input).
  for (const key of Object.keys(answers)) {
    if (!validIds.has(Number(key))) {
      return jsonResponse(400, { error: "Submitted answers contain an invalid question ID." });
    }
  }

  const percentage = Math.round((score / QUIZ_META.totalMarks) * 100);

  // ---- 4. Duplicate / attempt-number detection via Netlify Blobs ----
  const store = getAttendanceStore();
  const regKey = safeKeyPart(registrationNumber);
  const indexKey = `index/${regKey}`;

  // Idempotency check: if this exact attempt (same clientSubmissionId) was
  // already recorded, return the SAME saved result instead of creating a
  // second attendance record. This is what makes "Retry Submission" safe.
  if (clientSubmissionId) {
    const idemKey = `submission-id/${regKey}/${safeKeyPart(clientSubmissionId)}`;
    const existing = await store.get(idemKey, { type: "json" });
    if (existing) {
      return jsonResponse(200, existing);
    }
  }

  let index = await store.get(indexKey, { type: "json" });
  if (!index) {
    index = { attemptCount: 0, hasOfficial: false };
  }

  const attemptNumber = index.attemptCount + 1;
  const attendanceRecord = index.hasOfficial ? "Retry" : "Official";

  // ---- 5. Build the record ----
  const submissionTime = now;
  const timeUsedSeconds = (submissionTime.getTime() - quizStartTime.getTime()) / 1000;

  const record = {
    fullName,
    registrationNumber,
    class: studentClass,
    score,
    percentage,
    quizStartTime: quizStartTime.toISOString(),
    submissionTime: submissionTime.toISOString(),
    submissionTimeDisplay: formatMalaysiaTime(submissionTime),
    timeUsed: formatTimeUsed(timeUsedSeconds),
    submissionMethod: submissionMethodRaw,
    attemptNumber,
    attendanceStatus: "Present",
    attendanceRecord,
    quizTitle: QUIZ_META.quizTitle,
    session: QUIZ_META.session,
    unit: QUIZ_META.unit
  };

  // ---- 6. Save record + updated index in Blobs ----
  const recordKey = `records/${regKey}/${attemptNumber}`;
  const resultPayload = { ...record, feedback };

  await store.setJSON(recordKey, record);
  await store.setJSON(indexKey, {
    attemptCount: attemptNumber,
    hasOfficial: index.hasOfficial || attendanceRecord === "Official"
  });
  if (clientSubmissionId) {
    const idemKey = `submission-id/${regKey}/${safeKeyPart(clientSubmissionId)}`;
    await store.setJSON(idemKey, resultPayload);
  }

  // ---- 7. Forward to Netlify Forms for the lecturer's CSV export ----
  await forwardToNetlifyForms(record);

  // ---- 8. Return verified result + delayed feedback to the browser ----
  return jsonResponse(200, resultPayload);
};
