import { DEFAULT_QUESTIONS } from '../data/questions.js';
import { DEFAULT_COURSES } from '../data/defaultCourses.js';
import { mapScoreToLevel } from '../utils/scoring.js';
import { supabase, isSupabaseConfigured } from './supabase.js';

const LOCAL_KEYS = {
  USED_QUESTION_IDS: 'tma_ielts_used_qids_v1',
  ACTIVE_SESSION: 'tma_ielts_active_session_v1',
  // Fallback keys used only when Supabase env vars are not configured
  FALLBACK_RESULTS: 'tma_ielts_results_v1',
  FALLBACK_COURSES: 'tma_ielts_courses_v1',
  FALLBACK_CUSTOM_QUESTIONS: 'tma_ielts_custom_questions_v1',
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

function safeParseJson(val, fallback) {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'object') return val;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val);
    } catch {
      return fallback;
    }
  }
  return fallback;
}

// ---------------- DB <-> APP MAPPERS ----------------

function mapResultFromDb(row) {
  const courseInfoRaw = row.selected_course_info;
  const courseInfo =
    typeof courseInfoRaw === 'string'
      ? safeParseJson(courseInfoRaw, { courseName: courseInfoRaw })
      : courseInfoRaw || {};

  const weightedScore = Number(row.weighted_score) || 0;
  const levelInfo = mapScoreToLevel(weightedScore);

  const answers = Array.isArray(row.answers)
    ? row.answers
    : safeParseJson(row.answers, []);

  const totalQuestions = answers.length || 30;
  const maxWeightedScore = answers.length
    ? answers.reduce((sum, item) => sum + (Number(item.weight) || 1), 0)
    : 60;

  const categoryBreakdown = safeParseJson(row.category_scores, {
    Grammar: 0,
    Vocabulary: 0,
    Reading: 0,
  });

  return {
    id: row.id,
    completedAt: row.created_at || new Date().toISOString(),
    studentName: row.full_name || '',
    username: row.telegram_username || '',
    userId: row.telegram_id || '',
    phone: row.phone || '',
    rawCorrect: Number(row.raw_score) || 0,
    totalQuestions,
    weightedScore,
    maxWeightedScore,
    cefr: row.cefr_level || levelInfo.cefr,
    courseName: levelInfo.courseName,
    ieltsBand: row.ielts_band || levelInfo.ieltsBand,
    summaryUz: levelInfo.summaryUz,
    selectedCourseId: row.selected_course_id || '',
    selectedCourseName: courseInfo.courseName || '',
    selectedTeacher: courseInfo.teacherName || '',
    selectedSchedule: courseInfo.schedule || '',
    bookedAt: courseInfo.bookedAt || null,
    categoryBreakdown,
    reviewItems: answers,
  };
}

function mapResultToDb(record) {
  return {
    full_name: record.studentName,
    telegram_username: record.username || null,
    telegram_id: record.userId ? String(record.userId) : null,
    phone: record.phone || null,
    raw_score: Number(record.rawCorrect) || 0,
    weighted_score: Number(record.weightedScore) || 0,
    cefr_level: record.cefr,
    ielts_band: record.ieltsBand,
    selected_course_id: record.selectedCourseId || null,
    selected_course_info: record.bookedAt
      ? {
          courseName: record.selectedCourseName || '',
          teacherName: record.selectedTeacher || '',
          schedule: record.selectedSchedule || '',
          bookedAt: record.bookedAt,
        }
      : null,
    category_scores: record.categoryBreakdown || {},
    answers: record.reviewItems || [],
  };
}

function mapCourseFromDb(row) {
  return {
    id: row.id,
    level: row.level,
    courseName: row.course_name,
    teacherName: row.teacher_name,
    teacherInfo: row.teacher_info || '',
    days: row.days,
    time: row.time,
    seats: Number(row.seats) || 0,
  };
}

function mapCourseToDb(course) {
  return {
    level: course.level,
    course_name: course.courseName,
    teacher_name: course.teacherName,
    teacher_info: course.teacherInfo || '',
    days: course.days,
    time: course.time,
    seats: Number(course.seats) || 0,
  };
}

function mapQuestionFromDb(row) {
  return {
    id: String(row.id),
    tier: Number(row.tier),
    category: row.category,
    passage: row.passage || undefined,
    question: row.question,
    options: Array.isArray(row.options)
      ? row.options
      : safeParseJson(row.options, []),
    correctIndex: Number(row.correct_index) || 0,
    isCustom: true,
  };
}

function mapQuestionToDb(q) {
  return {
    tier: Number(q.tier),
    category: q.category,
    passage: q.passage || null,
    question: q.question,
    options: q.options,
    correct_index: Number(q.correctIndex) || 0,
  };
}

/**
 * Storage Service
 * Primary persistence: Supabase (`results`, `courses`, `custom_questions`)
 * Local persistence: `localStorage` strictly for `usedQuestionIds` & `activeSession`
 * (with automatic local fallback when Supabase env vars are not configured).
 */
export const storage = {
  // ---------------- RESULTS / STUDENT LEADS ----------------
  async getResults() {
    if (!isSupabaseConfigured) {
      const items = readJSON(LOCAL_KEYS.FALLBACK_RESULTS, []);
      return Array.isArray(items) ? items : [];
    }

    const { data, error } = await supabase
      .from('results')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(`Natijalarni yuklashda xatolik: ${error.message}`);
    }

    return (data || []).map(mapResultFromDb);
  },

  async saveResult(resultRecord) {
    if (!isSupabaseConfigured) {
      const localRecord = {
        ...resultRecord,
        id:
          resultRecord.id ||
          `res_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        completedAt: resultRecord.completedAt || new Date().toISOString(),
      };
      const current = readJSON(LOCAL_KEYS.FALLBACK_RESULTS, []);
      const updated = [localRecord, ...current];
      writeJSON(LOCAL_KEYS.FALLBACK_RESULTS, updated);
      return localRecord;
    }

    const payload = mapResultToDb(resultRecord);
    const { data, error } = await supabase
      .from('results')
      .insert(payload)
      .select()
      .single();

    if (error) {
      throw new Error(`Natijani saqlashda xatolik: ${error.message}`);
    }

    return mapResultFromDb(data);
  },

  async updateResultBooking(resultId, bookingData) {
    if (!isSupabaseConfigured) {
      const current = readJSON(LOCAL_KEYS.FALLBACK_RESULTS, []);
      const updated = current.map((item) =>
        item.id === resultId ? { ...item, ...bookingData } : item
      );
      writeJSON(LOCAL_KEYS.FALLBACK_RESULTS, updated);
      return updated.find((item) => item.id === resultId) || null;
    }

    const { data, error } = await supabase
      .from('results')
      .update({
        phone: bookingData.phone,
        selected_course_id: bookingData.selectedCourseId || null,
        selected_course_info: {
          courseName: bookingData.selectedCourseName || '',
          teacherName: bookingData.selectedTeacher || '',
          schedule: bookingData.selectedSchedule || '',
          bookedAt: bookingData.bookedAt || new Date().toISOString(),
        },
      })
      .eq('id', resultId)
      .select()
      .single();

    if (error) {
      throw new Error(`Arizani yuborishda xatolik: ${error.message}`);
    }

    return mapResultFromDb(data);
  },

  async deleteResult(resultId) {
    if (!isSupabaseConfigured) {
      const current = readJSON(LOCAL_KEYS.FALLBACK_RESULTS, []);
      const updated = current.filter((item) => item.id !== resultId);
      writeJSON(LOCAL_KEYS.FALLBACK_RESULTS, updated);
      return updated;
    }

    const { error } = await supabase.from('results').delete().eq('id', resultId);
    if (error) {
      throw new Error(`Natijani o‘chirishda xatolik: ${error.message}`);
    }
    return this.getResults();
  },

  // ---------------- COURSES / GROUPS ----------------
  async getCourses() {
    if (!isSupabaseConfigured) {
      const stored = readJSON(LOCAL_KEYS.FALLBACK_COURSES, null);
      if (!Array.isArray(stored) || stored.length === 0) {
        writeJSON(LOCAL_KEYS.FALLBACK_COURSES, DEFAULT_COURSES);
        return [...DEFAULT_COURSES];
      }
      return stored;
    }

    const { data, error } = await supabase
      .from('courses')
      .select('*')
      .order('level', { ascending: true });

    if (error) {
      throw new Error(`Guruhlarni yuklashda xatolik: ${error.message}`);
    }

    // Auto-seed Supabase `courses` table with defaultCourses if empty
    if (!data || data.length === 0) {
      const seedPayload = DEFAULT_COURSES.map(mapCourseToDb);
      const { data: seeded, error: seedError } = await supabase
        .from('courses')
        .insert(seedPayload)
        .select();

      if (seedError) {
        throw new Error(`Guruhlarni boshlang‘ich yuklashda xatolik: ${seedError.message}`);
      }
      return (seeded || []).map(mapCourseFromDb);
    }

    return data.map(mapCourseFromDb);
  },

  async saveCourse(courseData) {
    if (!isSupabaseConfigured) {
      const current = await this.getCourses();
      if (courseData.id) {
        const exists = current.some((c) => c.id === courseData.id);
        if (exists) {
          const updated = current.map((c) =>
            c.id === courseData.id ? { ...c, ...courseData } : c
          );
          writeJSON(LOCAL_KEYS.FALLBACK_COURSES, updated);
          return updated;
        }
      }
      const newCourse = {
        ...courseData,
        id:
          courseData.id ||
          `course_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      };
      const updated = [...current, newCourse];
      writeJSON(LOCAL_KEYS.FALLBACK_COURSES, updated);
      return updated;
    }

    const payload = mapCourseToDb(courseData);

    if (courseData.id) {
      const { error } = await supabase
        .from('courses')
        .update(payload)
        .eq('id', courseData.id);
      if (error) {
        throw new Error(`Guruhni yangilashda xatolik: ${error.message}`);
      }
    } else {
      const { error } = await supabase.from('courses').insert(payload);
      if (error) {
        throw new Error(`Yangi guruh qo‘shishda xatolik: ${error.message}`);
      }
    }

    return this.getCourses();
  },

  async deleteCourse(courseId) {
    if (!isSupabaseConfigured) {
      const current = await this.getCourses();
      const updated = current.filter((c) => c.id !== courseId);
      writeJSON(LOCAL_KEYS.FALLBACK_COURSES, updated);
      return updated;
    }

    const { error } = await supabase.from('courses').delete().eq('id', courseId);
    if (error) {
      throw new Error(`Guruhni o‘chirishda xatolik: ${error.message}`);
    }
    return this.getCourses();
  },

  async decrementCourseSeat(courseId) {
    if (!isSupabaseConfigured) {
      const current = await this.getCourses();
      const updated = current.map((c) =>
        c.id === courseId && Number(c.seats) > 0
          ? { ...c, seats: Number(c.seats) - 1 }
          : c
      );
      writeJSON(LOCAL_KEYS.FALLBACK_COURSES, updated);
      return updated;
    }

    const { data: courseRow, error: fetchError } = await supabase
      .from('courses')
      .select('seats')
      .eq('id', courseId)
      .single();

    if (fetchError) {
      throw new Error(`Joy sonini tekshirishda xatolik: ${fetchError.message}`);
    }

    const currentSeats = Number(courseRow?.seats) || 0;
    if (currentSeats > 0) {
      const { error: updateError } = await supabase
        .from('courses')
        .update({ seats: currentSeats - 1 })
        .eq('id', courseId);

      if (updateError) {
        throw new Error(`Joy sonini yangilashda xatolik: ${updateError.message}`);
      }
    }

    return this.getCourses();
  },

  // ---------------- QUESTION BANK ----------------
  async getCustomQuestions() {
    if (!isSupabaseConfigured) {
      const items = readJSON(LOCAL_KEYS.FALLBACK_CUSTOM_QUESTIONS, []);
      return Array.isArray(items) ? items : [];
    }

    const { data, error } = await supabase
      .from('custom_questions')
      .select('*');

    if (error) {
      throw new Error(`Savollarni yuklashda xatolik: ${error.message}`);
    }

    return (data || []).map(mapQuestionFromDb);
  },

  async getAllQuestions() {
    let custom = [];
    try {
      custom = (await this.getCustomQuestions()).map((q) => ({
        ...q,
        isCustom: true,
      }));
    } catch (err) {
      console.warn('Could not load custom questions from Supabase, using built-in bank:', err);
    }
    const builtIn = DEFAULT_QUESTIONS.map((q) => ({ ...q, isCustom: false }));
    return [...builtIn, ...custom];
  },

  async addCustomQuestion(questionObj) {
    if (!isSupabaseConfigured) {
      const current = await this.getCustomQuestions();
      const newQuestion = {
        ...questionObj,
        id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        tier: Number(questionObj.tier),
        correctIndex: Number(questionObj.correctIndex),
        isCustom: true,
      };
      const updated = [...current, newQuestion];
      writeJSON(LOCAL_KEYS.FALLBACK_CUSTOM_QUESTIONS, updated);
      return newQuestion;
    }

    const payload = mapQuestionToDb(questionObj);
    const { data, error } = await supabase
      .from('custom_questions')
      .insert(payload)
      .select()
      .single();

    if (error) {
      throw new Error(`Savol qo‘shishda xatolik: ${error.message}`);
    }

    return mapQuestionFromDb(data);
  },

  async deleteCustomQuestion(questionId) {
    if (!isSupabaseConfigured) {
      const current = await this.getCustomQuestions();
      const updated = current.filter((q) => q.id !== questionId);
      writeJSON(LOCAL_KEYS.FALLBACK_CUSTOM_QUESTIONS, updated);
      return updated;
    }

    const { error } = await supabase
      .from('custom_questions')
      .delete()
      .eq('id', questionId);

    if (error) {
      throw new Error(`Savolni o‘chirishda xatolik: ${error.message}`);
    }
    return this.getCustomQuestions();
  },

  // ---------------- USED QUESTION IDS (LOCAL ANTI-REPEAT) ----------------
  getUsedQuestionIds() {
    const ids = readJSON(LOCAL_KEYS.USED_QUESTION_IDS, []);
    return Array.isArray(ids) ? ids : [];
  },

  addUsedQuestionIds(newIds) {
    const existing = new Set(this.getUsedQuestionIds());
    newIds.forEach((id) => existing.add(id));
    const arr = Array.from(existing);
    writeJSON(LOCAL_KEYS.USED_QUESTION_IDS, arr);
    return arr;
  },

  replaceUsedQuestionIds(ids) {
    writeJSON(LOCAL_KEYS.USED_QUESTION_IDS, Array.from(new Set(ids)));
  },

  // ---------------- ACTIVE QUIZ SESSION (LOCAL AUTO-SAVE) ----------------
  getActiveSession() {
    return readJSON(LOCAL_KEYS.ACTIVE_SESSION, null);
  },

  saveActiveSession(sessionData) {
    return writeJSON(LOCAL_KEYS.ACTIVE_SESSION, {
      ...sessionData,
      updatedAt: Date.now(),
    });
  },

  clearActiveSession() {
    try {
      localStorage.removeItem(LOCAL_KEYS.ACTIVE_SESSION);
    } catch (err) {
      console.warn('Error clearing active session:', err);
    }
  },
};
