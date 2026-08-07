/**
 * netlify/functions/quiz-status.js
 *
 * Purpose: give the browser the TRUE server time and tell it whether the
 * quiz can still be started. We never trust the student's device clock for
 * this decision — only this function's own "new Date()" (which runs on
 * Netlify's servers) counts.
 *
 * Called: once when Welcome Screen 2 loads, and again right before
 * "Start Quiz" is clicked (in case the student left the tab open a while).
 *
 * Returns JSON:
 * {
 *   serverTimeISO,        // current server time, ISO 8601
 *   deadlineISO,          // official deadline, ISO 8601
 *   minutesRemaining,     // minutes left before deadline (can be negative)
 *   canStart,             // true only if >= 5 full minutes remain
 *   isPastDeadline        // true if deadline already passed
 * }
 */

const { QUIZ_META } = require("../../questions.js");

const MIN_MINUTES_TO_START = 5;

exports.handler = async function handler() {
  const now = new Date();
  const deadline = new Date(QUIZ_META.deadlineISO);

  const msRemaining = deadline.getTime() - now.getTime();
  const minutesRemaining = msRemaining / 60000;

  const isPastDeadline = msRemaining <= 0;
  const canStart = minutesRemaining >= MIN_MINUTES_TO_START;

  return {
    statusCode: 200,
    headers: {
      "Content-Type": "application/json",
      // Never cache this response — it must always reflect the real clock.
      "Cache-Control": "no-store, no-cache, must-revalidate"
    },
    body: JSON.stringify({
      serverTimeISO: now.toISOString(),
      deadlineISO: deadline.toISOString(),
      minutesRemaining: Math.round(minutesRemaining * 100) / 100,
      canStart,
      isPastDeadline
    })
  };
};
