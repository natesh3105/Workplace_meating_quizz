/**
 * script.js
 * Workplace Meetings: Formative Quiz — client-side application logic.
 *
 * IMPORTANT: this file NEVER decides the official score, attempt number,
 * or Official/Retry status. It calculates a temporary score just so the
 * Results screen can render instantly; the number that actually gets
 * saved as the attendance record always comes back from
 * netlify/functions/submit-quiz.js. See section "Server-confirmed result"
 * below.
 */

(function () {
  "use strict";

  const STORAGE_KEY = "due30072_quiz_state_v1";
  const TOTAL_QUESTIONS = QUIZ_QUESTIONS.length; // 15
  const DURATION_MS = QUIZ_META.durationMinutes * 60 * 1000;

  // ---------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------
  let state = loadState() || freshState();

  function freshState() {
    return {
      student: { fullName: "", registrationNumber: "", class: "" },
      screen: "welcome1",
      currentQuestion: 0,
      answers: {},
      quizStartTime: null, // ISO string, set when Start Quiz clicked
      timerEndTime: null, // ISO string
      clientSubmissionId: null,
      pendingSubmissionPayload: null, // saved if a submit attempt fails
      serverResult: null // the verified result once submission succeeds
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage unavailable — app still works, just no refresh recovery */
    }
  }

  function resetForNewOverallAttempt() {
    // Used by "Retry Quiz": keep identity, wipe answers/timer/result.
    state.currentQuestion = 0;
    state.answers = {};
    state.quizStartTime = null;
    state.timerEndTime = null;
    state.clientSubmissionId = null;
    state.pendingSubmissionPayload = null;
    state.serverResult = null;
    saveState();
  }

  // ---------------------------------------------------------------------
  // Small helpers
  // ---------------------------------------------------------------------
  function $(id) { return document.getElementById(id); }

  function announce(message) {
    const region = $("live-region");
    region.textContent = "";
    // Force a DOM change so screen readers re-announce identical text.
    window.setTimeout(() => { region.textContent = message; }, 30);
  }

  function showScreen(name) {
    const ids = [
      "welcome1", "welcome2", "question", "submitting",
      "submit-failed", "results", "review", "closed"
    ];
    ids.forEach((id) => {
      $("screen-" + id).classList.toggle("hidden", id !== name);
    });
    state.screen = name;
    saveState();
    window.scrollTo(0, 0);
  }

  function pad2(n) { return String(n).padStart(2, "0"); }

  function formatMMSS(ms) {
    const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${pad2(m)}:${pad2(s)}`;
  }

  function uuid() {
    if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID();
    return "id-" + Date.now() + "-" + Math.random().toString(16).slice(2);
  }

  // ---------------------------------------------------------------------
  // Populate Class dropdown
  // ---------------------------------------------------------------------
  function populateClassOptions() {
    const select = $("select-class");
    CLASS_OPTIONS.forEach((label) => {
      const opt = document.createElement("option");
      opt.value = label;
      opt.textContent = label;
      select.appendChild(opt);
    });
  }

  // ---------------------------------------------------------------------
  // WELCOME SCREEN 1 — Student Information
  // ---------------------------------------------------------------------
  function initWelcome1() {
    $("input-fullname").value = state.student.fullName || "";
    $("input-regnumber").value = state.student.registrationNumber || "";
    $("select-class").value = state.student.class || "";

    $("form-welcome1").addEventListener("submit", function (e) {
      e.preventDefault();
      const fullName = $("input-fullname").value.trim().replace(/\s+/g, " ");
      const registrationNumber = $("input-regnumber").value.trim().replace(/\s+/g, " ");
      const studentClass = $("select-class").value;

      const errorBox = $("welcome1-error");

      if (!fullName || !registrationNumber || !studentClass) {
        errorBox.textContent = "Please complete all fields before continuing.";
        errorBox.classList.remove("hidden");
        announce("Please complete all fields before continuing.");
        return;
      }

      errorBox.classList.add("hidden");
      state.student = { fullName, registrationNumber, class: studentClass };
      saveState();
      goToWelcome2();
    });
  }

  // ---------------------------------------------------------------------
  // WELCOME SCREEN 2 — Instructions + deadline check
  // ---------------------------------------------------------------------
  function goToWelcome2() {
    showScreen("welcome2");
    checkQuizStatusForStart();
  }

  async function checkQuizStatusForStart() {
    const statusBox = $("welcome2-status");
    const startBtn = $("btn-start-quiz");
    startBtn.disabled = true;

    try {
      const res = await fetch("/.netlify/functions/quiz-status");
      const data = await res.json();

      if (data.isPastDeadline) {
        statusBox.textContent = "This quiz is closed. The submission deadline has passed.";
        statusBox.classList.remove("hidden");
        statusBox.classList.add("error");
        startBtn.disabled = true;
        announce(statusBox.textContent);
      } else if (!data.canStart) {
        statusBox.textContent = "You cannot start the quiz because there is not enough time remaining before the deadline.";
        statusBox.classList.remove("hidden");
        statusBox.classList.add("error");
        startBtn.disabled = true;
        announce(statusBox.textContent);
      } else {
        statusBox.classList.add("hidden");
        startBtn.disabled = false;
      }
    } catch (err) {
      // Network problem checking status — do not silently allow starting
      // without a server-verified window; ask the student to retry.
      statusBox.textContent = "Could not verify the quiz deadline. Please check your connection and reopen this page.";
      statusBox.classList.remove("hidden");
      statusBox.classList.add("error");
      startBtn.disabled = true;
    }
  }

  $("btn-start-quiz").addEventListener("click", async function () {
    // Re-check right before starting, per spec: check server time again.
    const startBtn = $("btn-start-quiz");
    startBtn.disabled = true;
    try {
      const res = await fetch("/.netlify/functions/quiz-status");
      const data = await res.json();
      if (!data.canStart) {
        checkQuizStatusForStart();
        return;
      }
    } catch {
      checkQuizStatusForStart();
      return;
    }

    const now = new Date();
    state.quizStartTime = now.toISOString();
    state.timerEndTime = new Date(now.getTime() + DURATION_MS).toISOString();
    state.currentQuestion = 0;
    state.answers = {};
    state.clientSubmissionId = uuid();
    saveState();

    goToQuestion(0);
    startTimerLoop();
  });

  // ---------------------------------------------------------------------
  // QUESTION SCREEN
  // ---------------------------------------------------------------------
  let timerIntervalId = null;
  let lastTimerStage = null; // "normal" | "amber" | "red" | "critical"

  function goToQuestion(index) {
    state.currentQuestion = index;
    saveState();
    renderQuestion();
    showScreen("question");
  }

  function renderQuestion() {
    const q = QUIZ_QUESTIONS[state.currentQuestion];
    const qNum = state.currentQuestion + 1;

    $("question-counter").textContent = `Question ${qNum} of ${TOTAL_QUESTIONS}`;
    $("question-text").textContent = q.question;

    const pct = Math.round((qNum / TOTAL_QUESTIONS) * 100);
    $("progress-fill").style.width = pct + "%";
    $("progress-percentage").textContent = pct + "% complete";

    const list = $("answers-list");
    list.innerHTML = "";
    const letters = ["A", "B", "C", "D"];
    const selected = state.answers[q.id];

    letters.forEach((letter) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "answer-card" + (selected === letter ? " selected" : "");
      card.setAttribute("role", "radio");
      card.setAttribute("aria-checked", selected === letter ? "true" : "false");

      const letterSpan = document.createElement("span");
      letterSpan.className = "option-letter";
      letterSpan.textContent = letter;
      letterSpan.setAttribute("aria-hidden", "true");

      const textSpan = document.createElement("span");
      textSpan.className = "option-text";
      textSpan.textContent = q.options[letter];

      card.appendChild(letterSpan);
      card.appendChild(textSpan);

      if (selected === letter) {
        const badge = document.createElement("span");
        badge.className = "selected-badge";
        badge.textContent = "Selected";
        card.appendChild(badge);
      }

      card.addEventListener("click", function () {
        state.answers[q.id] = letter;
        saveState();
        renderQuestion();
      });

      list.appendChild(card);
    });

    $("btn-previous").disabled = state.currentQuestion === 0;
    $("btn-next").disabled = !selected;
    $("btn-next").textContent = qNum === TOTAL_QUESTIONS ? "Submit Quiz" : "Next";
  }

  $("btn-previous").addEventListener("click", function () {
    if (state.currentQuestion > 0) goToQuestion(state.currentQuestion - 1);
  });

  $("btn-next").addEventListener("click", function () {
    const isLast = state.currentQuestion === TOTAL_QUESTIONS - 1;
    if (isLast) {
      attemptManualSubmit();
    } else {
      goToQuestion(state.currentQuestion + 1);
    }
  });

  function findUnansweredQuestionNumbers() {
    const missing = [];
    QUIZ_QUESTIONS.forEach((q, i) => {
      if (!state.answers[q.id]) missing.push(i + 1);
    });
    return missing;
  }

  function attemptManualSubmit() {
    const missing = findUnansweredQuestionNumbers();
    if (missing.length > 0) {
      $("modal-unanswered-list").textContent =
        "Unanswered question" + (missing.length > 1 ? "s" : "") + ": " + missing.join(", ");
      $("modal-unanswered").classList.remove("hidden");
      return;
    }
    $("modal-submit").classList.remove("hidden");
  }

  $("btn-unanswered-close").addEventListener("click", function () {
    $("modal-unanswered").classList.add("hidden");
  });

  $("btn-modal-cancel").addEventListener("click", function () {
    $("modal-submit").classList.add("hidden");
  });

  $("btn-modal-submit").addEventListener("click", function () {
    $("modal-submit").classList.add("hidden");
    submitQuiz("Manual");
  });

  // ---------------------------------------------------------------------
  // TIMER (single overall 5-minute countdown)
  // ---------------------------------------------------------------------
  function startTimerLoop() {
    if (timerIntervalId) window.clearInterval(timerIntervalId);
    lastTimerStage = null;
    tickTimer();
    timerIntervalId = window.setInterval(tickTimer, 250);
  }

  function stopTimerLoop() {
    if (timerIntervalId) {
      window.clearInterval(timerIntervalId);
      timerIntervalId = null;
    }
  }

  function tickTimer() {
    if (!state.timerEndTime) return;
    const remainingMs = new Date(state.timerEndTime).getTime() - Date.now();
    const display = $("timer-display");

    display.textContent = formatMMSS(remainingMs);

    const remainingSeconds = remainingMs / 1000;
    let stage = "normal";
    if (remainingSeconds <= 10) stage = "critical";
    else if (remainingSeconds <= 60) stage = "red";
    else if (remainingSeconds <= 120) stage = "amber";

    if (stage !== lastTimerStage) {
      display.classList.remove("timer-amber", "timer-red", "timer-critical");
      if (stage === "amber") display.classList.add("timer-amber");
      if (stage === "red") display.classList.add("timer-red");
      if (stage === "critical") display.classList.add("timer-critical");

      if (stage === "amber") announce("Two minutes remaining.");
      if (stage === "red") announce("One minute remaining.");
      if (stage === "critical" && lastTimerStage !== "critical") announce("Ten seconds remaining.");

      lastTimerStage = stage;
    }

    if (remainingMs <= 0) {
      stopTimerLoop();
      display.textContent = "00:00";
      autoSubmitOnTimeUp();
    }
  }

  function autoSubmitOnTimeUp() {
    announce("Time is up. Your quiz has been submitted automatically.");
    submitQuiz("Auto-submitted");
  }

  // ---------------------------------------------------------------------
  // SUBMISSION (talks to netlify/functions/submit-quiz.js)
  // ---------------------------------------------------------------------
  let submissionInFlight = false;

  function buildSubmissionPayload(submissionMethod) {
    return {
      fullName: state.student.fullName,
      registrationNumber: state.student.registrationNumber,
      class: state.student.class,
      answers: state.answers,
      quizStartTime: state.quizStartTime,
      submissionMethod,
      clientSubmissionId: state.clientSubmissionId
    };
  }

  function submitQuiz(submissionMethod) {
    if (submissionInFlight) return;
    stopTimerLoop();

    const payload = buildSubmissionPayload(submissionMethod);
    state.pendingSubmissionPayload = payload;
    saveState();

    sendSubmission(payload);
  }

  function sendSubmission(payload) {
    submissionInFlight = true;
    showScreen("submitting");

    fetch("/.netlify/functions/submit-quiz", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("Server rejected submission");
        const data = await res.json();
        submissionInFlight = false;
        state.serverResult = data;
        state.pendingSubmissionPayload = null;
        saveState();
        renderResults();
        showScreen("results");
        announce("Quiz submitted successfully. Your participation has been recorded for attendance.");
      })
      .catch(() => {
        submissionInFlight = false;
        showScreen("submit-failed");
        announce("Your quiz could not be recorded. Please check your internet connection and try again.");
      });
  }

  $("btn-retry-submission").addEventListener("click", function () {
    if (state.pendingSubmissionPayload) {
      sendSubmission(state.pendingSubmissionPayload);
    }
  });

  // ---------------------------------------------------------------------
  // RESULTS SCREEN
  // ---------------------------------------------------------------------
  function performanceMessageFor(score) {
    if (score >= 13) return { text: "Excellent. You understand the topic well.", cls: "excellent" };
    if (score >= 10) return { text: "Good. Review a few meeting purposes and roles.", cls: "good" };
    if (score >= 7) return { text: "Fair. Read the notes again and retry the quiz.", cls: "fair" };
    return { text: "More practice is needed. Review both pages before trying again.", cls: "needs-practice" };
  }

  function renderResults() {
    const r = state.serverResult;
    if (!r) return;

    $("result-score").textContent = `${r.score} / ${QUIZ_META.totalMarks}`;
    $("result-percentage").textContent = `${r.percentage}%`;

    const perf = performanceMessageFor(r.score);
    const perfBox = $("result-performance-message");
    perfBox.textContent = perf.text;
    perfBox.className = "performance-message " + perf.cls;

    $("result-fullname").textContent = r.fullName;
    $("result-regnumber").textContent = r.registrationNumber;
    $("result-class").textContent = r.class;
    $("result-submission-time").textContent = r.submissionTimeDisplay || r.submissionTime;
    $("result-submission-method").textContent = r.submissionMethod;
    $("result-attempt-number").textContent = r.attemptNumber;
    $("result-attendance-record").textContent = r.attendanceRecord;
  }

  $("btn-review-answers").addEventListener("click", function () {
    renderReview();
    showScreen("review");
  });

  $("btn-back-to-results").addEventListener("click", function () {
    showScreen("results");
  });

  function renderReview() {
    const r = state.serverResult;
    if (!r || !r.feedback) return;
    const container = $("review-list");
    container.innerHTML = "";

    r.feedback.forEach((item, i) => {
      const box = document.createElement("div");
      box.className = "review-item " + (item.isCorrect ? "is-correct" : "is-incorrect");

      const qNumber = document.createElement("div");
      qNumber.className = "review-q-number";
      qNumber.textContent = `Question ${i + 1}`;
      box.appendChild(qNumber);

      const qText = document.createElement("p");
      qText.textContent = item.question;
      box.appendChild(qText);

      const yourAnswer = document.createElement("p");
      if (item.studentAnswer) {
        yourAnswer.innerHTML = `<strong>Your answer:</strong> ${item.studentAnswer}. ${escapeHtml(item.options[item.studentAnswer])}`;
      } else {
        yourAnswer.innerHTML = `<strong>Your answer:</strong> Not answered`;
      }
      box.appendChild(yourAnswer);

      const correctAnswer = document.createElement("p");
      correctAnswer.innerHTML = `<strong>Correct answer:</strong> ${item.correctAnswer}. ${escapeHtml(item.options[item.correctAnswer])}`;
      box.appendChild(correctAnswer);

      const status = document.createElement("p");
      status.className = "review-status";
      status.textContent = item.isCorrect ? "Correct" : "Incorrect";
      box.appendChild(status);

      const explanation = document.createElement("p");
      explanation.className = "review-explanation";
      explanation.innerHTML = `<strong>Explanation:</strong> ${escapeHtml(item.explanation)}`;
      box.appendChild(explanation);

      container.appendChild(box);
    });
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  // ---------------------------------------------------------------------
  // RETRY QUIZ — back to Welcome Screen 2, new approved attempt
  // ---------------------------------------------------------------------
  $("btn-retry-quiz").addEventListener("click", function () {
    resetForNewOverallAttempt();
    goToWelcome2();
  });

  // ---------------------------------------------------------------------
  // Boot / resume
  // ---------------------------------------------------------------------
  function boot() {
    populateClassOptions();
    initWelcome1();

    // Resume mid-quiz after a refresh.
    if (state.screen === "question" && state.timerEndTime) {
      const remainingMs = new Date(state.timerEndTime).getTime() - Date.now();
      if (remainingMs <= 0) {
        // Timer already expired while the tab was closed/refreshed.
        showScreen("submitting");
        autoSubmitOnTimeUp();
        return;
      }
      renderQuestion();
      showScreen("question");
      startTimerLoop();
      return;
    }

    if (state.screen === "submit-failed" && state.pendingSubmissionPayload) {
      showScreen("submit-failed");
      return;
    }

    if (state.screen === "results" && state.serverResult) {
      renderResults();
      showScreen("results");
      return;
    }

    if (state.screen === "review" && state.serverResult) {
      renderResults();
      renderReview();
      showScreen("review");
      return;
    }

    if (state.screen === "welcome2") {
      goToWelcome2();
      return;
    }

    showScreen("welcome1");
  }

  boot();
})();
