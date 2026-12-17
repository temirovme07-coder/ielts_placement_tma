import { DEFAULT_QUESTIONS } from '../data/questions.js';
import { DEFAULT_COURSES } from '../data/defaultCourses.js';

const KEYS = {
  RESULTS: 'tma_ielts_results_v1',
  COURSES: 'tma_ielts_courses_v1',
  CUSTOM_QUESTIONS: 'tma_ielts_custom_questions_v1',
  USED_QUESTION_IDS: 'tma_ielts_used_qids_v1',
  ACTIVE_SESSION: 'tma_ielts_active_session_v1',
};

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch (err) {
    console.warn(`Storage read error for ${key}:`, err);
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    console.warn(`Storage write error for ${key}:`, err);
    return false;
  }
}

/**
 * Isolated Storage Service
 * Designed with clean async-ready boundaries so localStorage can be swapped for Supabase later.
 */
export const storage = {
  // ---------------- RESULTS / STUDENT LEADS ----------------
  getResults() {
    const items = readJSON(KEYS.RESULTS, []);
    return Array.isArray(items) ? items : [];
  },

  saveResult(resultRecord) {
    const current = this.getResults();
    const index = current.findIndex((r) => r.id === resultRecord.id);
    const updated =
      index >= 0
        ? current.map((r, i) => (i === index ? { ...r, ...resultRecord } : r))
        : [resultRecord, ...current];
    writeJSON(KEYS.RESULTS, updated);
    return resultRecord;
  },

  updateResultBooking(resultId, bookingData) {
    const current = this.getResults();
    const updated = current.map((item) =>
      item.id === resultId ? { ...item, ...bookingData } : item
    );
    writeJSON(KEYS.RESULTS, updated);
    return updated.find((item) => item.id === resultId) || null;
  },

  deleteResult(resultId) {
    const current = this.getResults();
    const updated = current.filter((item) => item.id !== resultId);
    writeJSON(KEYS.RESULTS, updated);
    return updated;
  },

  // ---------------- COURSES / GROUPS ----------------
  getCourses() {
    const stored = readJSON(KEYS.COURSES, null);
    if (!Array.isArray(stored) || stored.length === 0) {
      writeJSON(KEYS.COURSES, DEFAULT_COURSES);
      return [...DEFAULT_COURSES];
    }
    return stored;
  },

  saveCourse(courseData) {
    const current = this.getCourses();
    if (courseData.id) {
      const exists = current.some((c) => c.id === courseData.id);
      if (exists) {
        const updated = current.map((c) =>
          c.id === courseData.id ? { ...c, ...courseData } : c
        );
        writeJSON(KEYS.COURSES, updated);
        return updated;
      }
    }
    const newCourse = {
      ...courseData,
      id: courseData.id || `course_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    };
    const updated = [...current, newCourse];
    writeJSON(KEYS.COURSES, updated);
    return updated;
  },

  deleteCourse(courseId) {
    const current = this.getCourses();
    const updated = current.filter((c) => c.id !== courseId);
    writeJSON(KEYS.COURSES, updated);
    return updated;
  },

  decrementCourseSeat(courseId) {
    const current = this.getCourses();
    const updated = current.map((c) =>
      c.id === courseId && Number(c.seats) > 0
        ? { ...c, seats: Number(c.seats) - 1 }
        : c
    );
    writeJSON(KEYS.COURSES, updated);
    return updated;
  },

  // ---------------- QUESTION BANK ----------------
  getCustomQuestions() {
    const items = readJSON(KEYS.CUSTOM_QUESTIONS, []);
    return Array.isArray(items) ? items : [];
  },

  getAllQuestions() {
    const custom = this.getCustomQuestions().map((q) => ({ ...q, isCustom: true }));
    const builtIn = DEFAULT_QUESTIONS.map((q) => ({ ...q, isCustom: false }));
    return [...builtIn, ...custom];
  },

  addCustomQuestion(questionObj) {
    const current = this.getCustomQuestions();
    const newQuestion = {
      ...questionObj,
      id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      tier: Number(questionObj.tier),
      correctIndex: Number(questionObj.correctIndex),
      isCustom: true,
    };
    const updated = [...current, newQuestion];
    writeJSON(KEYS.CUSTOM_QUESTIONS, updated);
    return newQuestion;
  },

  deleteCustomQuestion(questionId) {
    const current = this.getCustomQuestions();
    const updated = current.filter((q) => q.id !== questionId);
    writeJSON(KEYS.CUSTOM_QUESTIONS, updated);
    return updated;
  },

  // ---------------- USED QUESTION IDS (ANTI-REPEAT) ----------------
  getUsedQuestionIds() {
    const ids = readJSON(KEYS.USED_QUESTION_IDS, []);
    return Array.isArray(ids) ? ids : [];
  },

  addUsedQuestionIds(newIds) {
    const existing = new Set(this.getUsedQuestionIds());
    newIds.forEach((id) => existing.add(id));
    const arr = Array.from(existing);
    writeJSON(KEYS.USED_QUESTION_IDS, arr);
    return arr;
  },

  replaceUsedQuestionIds(ids) {
    writeJSON(KEYS.USED_QUESTION_IDS, Array.from(new Set(ids)));
  },

  // ---------------- ACTIVE QUIZ SESSION (AUTO-SAVE) ----------------
  getActiveSession() {
    return readJSON(KEYS.ACTIVE_SESSION, null);
  },

  saveActiveSession(sessionData) {
    return writeJSON(KEYS.ACTIVE_SESSION, {
      ...sessionData,
      updatedAt: Date.now(),
    });
  },

  clearActiveSession() {
    try {
      localStorage.removeItem(KEYS.ACTIVE_SESSION);
    } catch (err) {
      console.warn('Error clearing active session:', err);
    }
  },
};
