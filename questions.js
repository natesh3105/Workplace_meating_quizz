/**
 * questions.js
 * Approved question bank for: Workplace Meetings: Formative Quiz
 * DUE30072 Technical English 2 — Unit 2.0: Meeting
 *
 * IMPORTANT:
 * - This file is loaded in the browser so the quiz can render questions and
 *   answer options WITHOUT the correct answer being used for scoring.
 * - The correctAnswer / explanation fields ARE present here so the app can
 *   show delayed feedback after the server confirms the submission.
 * - The OFFICIAL score that becomes the attendance record is always
 *   recalculated on the server (netlify/functions/submit-quiz.js) from its
 *   own independent copy of this same answer key. A student editing this
 *   file in their own browser cannot change their saved attendance score.
 *
 * To edit questions: change the text inside "question" or "options".
 * To edit the correct answer: change "correctAnswer" (must be "A","B","C" or "D").
 * Keep the SAME "id" numbers (1-15) — the server uses id to match answers.
 */

const QUIZ_QUESTIONS = [
  {
    id: 1,
    question: "Which is a common purpose of a workplace meeting?",
    options: {
      A: "To decorate the office",
      B: "To share information",
      C: "To change the company logo",
      D: "To organise a holiday trip"
    },
    correctAnswer: "B",
    explanation: "Workplace meetings are often used to share important information and updates.",
    bloomLevel: "Remembering"
  },
  {
    id: 2,
    question: "A project manager reports a change in the work schedule. What is the purpose of the meeting?",
    options: {
      A: "To share information",
      B: "To discuss safety",
      C: "To present a proposal",
      D: "To assign responsibilities"
    },
    correctAnswer: "A",
    explanation: "A schedule change is an important project update. The purpose is to share information.",
    bloomLevel: "Understanding"
  },
  {
    id: 3,
    question: "Which situation is an example of discussing a problem?",
    options: {
      A: "A team talks about a machine breakdown.",
      B: "A manager gives a welcome speech.",
      C: "A worker prepares a meeting room.",
      D: "A secretary prints the agenda."
    },
    correctAnswer: "A",
    explanation: "A machine breakdown is a workplace problem that the team needs to discuss.",
    bloomLevel: "Understanding"
  },
  {
    id: 4,
    question: "A team compares several solutions and chooses one action. What is the main purpose of the meeting?",
    options: {
      A: "To review progress",
      B: "To solve a problem",
      C: "To share information",
      D: "To introduce a participant"
    },
    correctAnswer: "B",
    explanation: "The team compares possible solutions and chooses an action to solve the problem.",
    bloomLevel: "Understanding"
  },
  {
    id: 5,
    question: "Which statement is true about making a decision?",
    options: {
      A: "The team selects the best option.",
      B: "The team only records attendance.",
      C: "The team prepares the meeting room.",
      D: "The team introduces new staff."
    },
    correctAnswer: "A",
    explanation: "Making a decision means selecting the best option from the available choices.",
    bloomLevel: "Remembering"
  },
  {
    id: 6,
    question: "Which meeting purpose is best for discussing tasks, resources and a schedule?",
    options: {
      A: "Planning a project",
      B: "Discussing safety",
      C: "Sharing information",
      D: "Presenting a problem"
    },
    correctAnswer: "A",
    explanation: "Project planning includes discussing tasks, resources and the work schedule.",
    bloomLevel: "Understanding"
  },
  {
    id: 7,
    question: "All of the following are purposes of workplace meetings except:",
    options: {
      A: "reviewing progress",
      B: "assigning responsibilities",
      C: "discussing safety",
      D: "choosing office furniture colours"
    },
    correctAnswer: "D",
    explanation: "Choosing office furniture colours is not one of the workplace meeting purposes studied in this unit.",
    bloomLevel: "Remembering"
  },
  {
    id: 8,
    question: "Which statement is false about reviewing progress?",
    options: {
      A: "The team checks completed work.",
      B: "The team checks project delays.",
      C: "The team studies the work schedule.",
      D: "The team selects a new company uniform."
    },
    correctAnswer: "D",
    explanation: "Reviewing progress involves checking completed work, schedules and delays. It does not involve selecting a company uniform.",
    bloomLevel: "Understanding"
  },
  {
    id: 9,
    question: "A Safety Officer reports unsafe conditions in a workshop. What is the best purpose of the meeting?",
    options: {
      A: "To plan a project",
      B: "To discuss safety",
      C: "To present a proposal",
      D: "To review attendance"
    },
    correctAnswer: "B",
    explanation: "Unsafe workshop conditions are safety hazards. The purpose is to discuss safety.",
    bloomLevel: "Understanding"
  },
  {
    id: 10,
    question: "Select the best answer. A meeting is held to decide who will inspect a machine and when the inspection must be completed. What is the purpose?",
    options: {
      A: "To assign responsibilities",
      B: "To share general information",
      C: "To introduce a new employee",
      D: "To plan a celebration"
    },
    correctAnswer: "A",
    explanation: "The meeting decides who will complete the task and when it must be completed.",
    bloomLevel: "Understanding"
  },
  {
    id: 11,
    question: "Who normally opens, leads and closes a formal meeting?",
    options: {
      A: "Secretary",
      B: "Chairperson",
      C: "Technical Officer",
      D: "Timekeeper"
    },
    correctAnswer: "B",
    explanation: "The Chairperson opens, leads, controls and closes the formal meeting.",
    bloomLevel: "Remembering"
  },
  {
    id: 12,
    question: "Which statement is true about the Secretary?",
    options: {
      A: "The Secretary repairs equipment.",
      B: "The Secretary records decisions and deadlines.",
      C: "The Secretary checks electrical wiring.",
      D: "The Secretary prepares cost estimates."
    },
    correctAnswer: "B",
    explanation: "The Secretary records the discussion, decisions, action items and deadlines.",
    bloomLevel: "Remembering"
  },
  {
    id: 13,
    question: "Who should explain technical information, test results and recommendations?",
    options: {
      A: "Project Manager",
      B: "Technical Officer",
      C: "Secretary",
      D: "Finance Officer"
    },
    correctAnswer: "B",
    explanation: "The Technical Officer provides technical information, test results and recommendations.",
    bloomLevel: "Understanding"
  },
  {
    id: 14,
    question: "Which role is responsible for identifying hazards and recommending safety measures?",
    options: {
      A: "Maintenance Officer",
      B: "Safety Officer",
      C: "Timekeeper",
      D: "Participant"
    },
    correctAnswer: "B",
    explanation: "The Safety Officer identifies hazards and recommends measures to reduce risks.",
    bloomLevel: "Understanding"
  },
  {
    id: 15,
    question: "Which statement is false?",
    options: {
      A: "The Project Manager may explain project delays.",
      B: "The Maintenance Officer may explain repair needs.",
      C: "The Finance Officer may provide budget information.",
      D: "The Timekeeper records all official meeting decisions."
    },
    correctAnswer: "D",
    explanation: "The Secretary records official decisions. The Timekeeper helps manage the meeting time.",
    bloomLevel: "Understanding"
  }
];

// Class options for the dropdown on Welcome Screen 1
const CLASS_OPTIONS = [
  "DKM3A (Monday)",
  "DEE3B (Monday)",
  "DTP3A (Tuesday)",
  "DEP3A (Tuesday)",
  "DKA3C (Thursday)",
  "DEE3D (Friday)"
];

// Quiz metadata shown on screens and saved with attendance records
const QUIZ_META = {
  courseCode: "DUE30072",
  courseName: "Technical English 2",
  session: "Session I: 2026/2027",
  unit: "Unit 2.0: Meeting",
  lecturer: "Madam Elnie Binti Henry Yapolai",
  quizTitle: "Workplace Meetings: Formative Quiz",
  durationMinutes: 5,
  totalMarks: 15,
  // ISO 8601 deadline, Asia/Kuala_Lumpur (UTC+8)
  deadlineISO: "2026-08-08T17:00:00+08:00"
};

// Make available to script.js (both are loaded as plain <script> tags)
if (typeof module !== "undefined" && module.exports) {
  module.exports = { QUIZ_QUESTIONS, CLASS_OPTIONS, QUIZ_META };
}
