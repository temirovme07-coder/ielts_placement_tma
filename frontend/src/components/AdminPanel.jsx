import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ArrowLeft,
  Users,
  BookOpen,
  HelpCircle,
  Plus,
  Pencil,
  Trash2,
  Search,
  ChevronRight,
  Phone,
  Calendar,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { storage } from '../services/storage.js';
import { hapticSelection, hapticImpact, hapticNotification } from '../services/telegram.js';
import StudentReviewModal from './StudentReviewModal.jsx';

const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];

const EMPTY_COURSE_FORM = {
  id: '',
  level: 'B1',
  courseName: '',
  teacherName: '',
  teacherInfo: '',
  days: 'Du / Chor / Jum',
  time: '16:00 - 17:30',
  seats: 6,
};

const EMPTY_QUESTION_FORM = {
  tier: 1,
  category: 'Grammar',
  passage: '',
  question: '',
  opt0: '',
  opt1: '',
  opt2: '',
  opt3: '',
  correctIndex: 0,
};

export default function AdminPanel({ onBack, onDataChanged }) {
  const [activeTab, setActiveTab] = useState('results');

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  // Results state
  const [results, setResults] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState('ALL');
  const [selectedStudent, setSelectedStudent] = useState(null);

  // Courses state
  const [courses, setCourses] = useState([]);
  const [showCourseForm, setShowCourseForm] = useState(false);
  const [courseForm, setCourseForm] = useState(EMPTY_COURSE_FORM);
  const [isSavingCourse, setIsSavingCourse] = useState(false);
  const [deletingCourseId, setDeletingCourseId] = useState('');

  // Questions state
  const [allQuestions, setAllQuestions] = useState([]);
  const [showQuestionForm, setShowQuestionForm] = useState(false);
  const [questionForm, setQuestionForm] = useState(EMPTY_QUESTION_FORM);
  const [questionFilterTier, setQuestionFilterTier] = useState('ALL');
  const [isSavingQuestion, setIsSavingQuestion] = useState(false);
  const [deletingQuestionId, setDeletingQuestionId] = useState('');

  const loadAllAdminData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const [loadedResults, loadedCourses, loadedQuestions] = await Promise.all([
        storage.getResults(),
        storage.getCourses(),
        storage.getAllQuestions(),
      ]);
      setResults(loadedResults);
      setCourses(loadedCourses);
      setAllQuestions(loadedQuestions);
    } catch (err) {
      setErrorMessage(
        err?.message || 'Admin ma’lumotlarini yuklashda xatolik yuz berdi.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllAdminData();
  }, [loadAllAdminData]);

  const filteredResults = useMemo(() => {
    return results.filter((r) => {
      const matchesLevel = levelFilter === 'ALL' || r.cefr === levelFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        r.studentName?.toLowerCase().includes(q) ||
        r.username?.toLowerCase().includes(q) ||
        r.phone?.toLowerCase().includes(q);
      return matchesLevel && matchesQuery;
    });
  }, [results, levelFilter, searchQuery]);

  const questionStats = useMemo(() => {
    const stats = {
      total: allQuestions.length,
      custom: allQuestions.filter((q) => q.isCustom).length,
      byTier: { 1: 0, 2: 0, 3: 0 },
      byCategory: { Grammar: 0, Vocabulary: 0, Reading: 0 },
    };
    allQuestions.forEach((q) => {
      if (stats.byTier[q.tier] !== undefined) stats.byTier[q.tier] += 1;
      if (stats.byCategory[q.category] !== undefined) stats.byCategory[q.category] += 1;
    });
    return stats;
  }, [allQuestions]);

  const filteredQuestions = useMemo(() => {
    if (questionFilterTier === 'ALL') return allQuestions;
    if (questionFilterTier === 'CUSTOM') return allQuestions.filter((q) => q.isCustom);
    return allQuestions.filter((q) => String(q.tier) === String(questionFilterTier));
  }, [allQuestions, questionFilterTier]);

  // Course CRUD handlers
  const handleSaveCourse = async (e) => {
    e.preventDefault();
    if (isSavingCourse) return;
    if (!courseForm.courseName.trim() || !courseForm.teacherName.trim()) return;

    setIsSavingCourse(true);
    setErrorMessage('');
    try {
      const updated = await storage.saveCourse({
        ...courseForm,
        seats: Number(courseForm.seats) || 0,
      });
      hapticNotification('success');
      setCourses(updated);
      setCourseForm(EMPTY_COURSE_FORM);
      setShowCourseForm(false);
      await onDataChanged?.();
    } catch (err) {
      hapticNotification('error');
      setErrorMessage(err?.message || 'Guruhni saqlashda xatolik yuz berdi.');
    } finally {
      setIsSavingCourse(false);
    }
  };

  const handleEditCourse = (course) => {
    hapticSelection();
    setCourseForm({ ...course });
    setShowCourseForm(true);
  };

  const handleDeleteCourse = async (courseId) => {
    if (deletingCourseId) return;
    setDeletingCourseId(courseId);
    setErrorMessage('');
    hapticImpact('medium');
    try {
      const updated = await storage.deleteCourse(courseId);
      setCourses(updated);
      await onDataChanged?.();
    } catch (err) {
      setErrorMessage(err?.message || 'Guruhni o‘chirishda xatolik yuz berdi.');
    } finally {
      setDeletingCourseId('');
    }
  };

  // Question CRUD handlers
  const handleAddQuestion = async (e) => {
    e.preventDefault();
    if (isSavingQuestion) return;
    if (
      !questionForm.question.trim() ||
      !questionForm.opt0.trim() ||
      !questionForm.opt1.trim() ||
      !questionForm.opt2.trim() ||
      !questionForm.opt3.trim()
    ) {
      return;
    }

    setIsSavingQuestion(true);
    setErrorMessage('');
    try {
      await storage.addCustomQuestion({
        tier: Number(questionForm.tier),
        category: questionForm.category,
        passage:
          questionForm.category === 'Reading' && questionForm.passage.trim()
            ? questionForm.passage.trim()
            : undefined,
        question: questionForm.question.trim(),
        options: [
          questionForm.opt0.trim(),
          questionForm.opt1.trim(),
          questionForm.opt2.trim(),
          questionForm.opt3.trim(),
        ],
        correctIndex: Number(questionForm.correctIndex),
      });

      hapticNotification('success');
      const refreshed = await storage.getAllQuestions();
      setAllQuestions(refreshed);
      setQuestionForm(EMPTY_QUESTION_FORM);
      setShowQuestionForm(false);
    } catch (err) {
      hapticNotification('error');
      setErrorMessage(err?.message || 'Savol qo‘shishda xatolik yuz berdi.');
    } finally {
      setIsSavingQuestion(false);
    }
  };

  const handleDeleteQuestion = async (qId) => {
    if (deletingQuestionId) return;
    setDeletingQuestionId(qId);
    setErrorMessage('');
    hapticImpact('medium');
    try {
      await storage.deleteCustomQuestion(qId);
      const refreshed = await storage.getAllQuestions();
      setAllQuestions(refreshed);
    } catch (err) {
      setErrorMessage(err?.message || 'Savolni o‘chirishda xatolik yuz berdi.');
    } finally {
      setDeletingQuestionId('');
    }
  };

  return (
    <div className="min-h-screen bg-tg-secondary flex flex-col safe-top safe-bottom">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-tg-sectionBg border-b border-slate-200/80 px-4 py-3">
        <div className="max-w-2xl mx-auto space-y-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                hapticSelection();
                onBack();
              }}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-tg-link"
            >
              <ArrowLeft className="w-4 h-4" />
              Chiqish
            </button>
            <h1 className="text-base font-bold text-tg-text">Admin Panel</h1>
            <button
              type="button"
              onClick={() => {
                hapticSelection();
                loadAllAdminData();
              }}
              disabled={isLoading}
              className="p-1.5 rounded-lg bg-tg-secondary text-tg-hint hover:text-tg-text disabled:opacity-50"
              title="Yangilash"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* 3 Tabs */}
          <div className="grid grid-cols-3 gap-1.5 bg-tg-secondary p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                hapticSelection();
                setActiveTab('results');
              }}
              className={`py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                activeTab === 'results'
                  ? 'bg-tg-sectionBg text-tg-text shadow-xs'
                  : 'text-tg-hint'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Natijalar
            </button>
            <button
              type="button"
              onClick={() => {
                hapticSelection();
                setActiveTab('courses');
              }}
              className={`py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                activeTab === 'courses'
                  ? 'bg-tg-sectionBg text-tg-text shadow-xs'
                  : 'text-tg-hint'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Guruhlar
            </button>
            <button
              type="button"
              onClick={() => {
                hapticSelection();
                setActiveTab('questions');
              }}
              className={`py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                activeTab === 'questions'
                  ? 'bg-tg-sectionBg text-tg-text shadow-xs'
                  : 'text-tg-hint'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" />
              Savollar
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 py-5">
        <div className="max-w-2xl mx-auto space-y-4">
          {errorMessage && (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-start gap-2 text-xs text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={loadAllAdminData}
                className="shrink-0 text-xs font-semibold text-red-700 underline"
              >
                Qayta urinish
              </button>
            </div>
          )}

          {isLoading ? (
            <div className="bg-tg-sectionBg rounded-2xl p-10 border border-slate-200/70 flex flex-col items-center justify-center gap-2.5">
              <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
              <p className="text-xs font-medium text-tg-hint">
                Ma&apos;lumotlar bazadan yuklanmoqda...
              </p>
            </div>
          ) : (
            <>
              {/* ==================== TAB 1: NATIJALAR ==================== */}
              {activeTab === 'results' && (
                <>
                  {/* Quick Stats */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="bg-tg-sectionBg rounded-xl p-3 border border-slate-200/70">
                      <p className="text-[11px] text-tg-hint">Jami testlar</p>
                      <p className="text-lg font-bold text-tg-text">{results.length}</p>
                    </div>
                    <div className="bg-tg-sectionBg rounded-xl p-3 border border-slate-200/70">
                      <p className="text-[11px] text-tg-hint">Yozilganlar</p>
                      <p className="text-lg font-bold text-emerald-600">
                        {results.filter((r) => Boolean(r.bookedAt)).length}
                      </p>
                    </div>
                    <div className="bg-tg-sectionBg rounded-xl p-3 border border-slate-200/70">
                      <p className="text-[11px] text-tg-hint">O‘rtacha ball</p>
                      <p className="text-lg font-bold text-blue-600">
                        {results.length > 0
                          ? Math.round(
                              results.reduce(
                                (sum, r) => sum + (r.weightedScore || 0),
                                0
                              ) / results.length
                            )
                          : 0}
                        /60
                      </p>
                    </div>
                  </div>

                  {/* Search & Filter */}
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-tg-hint absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Ism, username yoki telefon..."
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-tg-sectionBg text-tg-text text-xs border border-slate-200/80 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                      />
                    </div>
                    <select
                      value={levelFilter}
                      onChange={(e) => setLevelFilter(e.target.value)}
                      className="px-3 py-2.5 rounded-xl bg-tg-sectionBg text-tg-text text-xs font-semibold border border-slate-200/80"
                    >
                      <option value="ALL">Barcha daraja</option>
                      {CEFR_LEVELS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Student List */}
                  {filteredResults.length === 0 ? (
                    <div className="bg-tg-sectionBg rounded-2xl p-8 text-center border border-slate-200/70">
                      <p className="text-sm font-semibold text-tg-text">
                        Hozircha natijalar yo‘q
                      </p>
                      <p className="text-xs text-tg-hint mt-1">
                        Talabalar testni yakunlagach, bu yerda ularning natijalari va
                        arizalarini ko‘rishingiz mumkin.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {filteredResults.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            hapticSelection();
                            setSelectedStudent(item);
                          }}
                          className="w-full text-left bg-tg-sectionBg rounded-2xl p-4 border border-slate-200/80 shadow-xs hover:border-blue-400 transition space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-bold text-tg-text">
                                  {item.studentName}
                                </span>
                                {item.username && (
                                  <span className="text-xs text-tg-link">
                                    {item.username}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-tg-hint mt-0.5">
                                {new Date(item.completedAt).toLocaleString('uz-UZ', {
                                  day: '2-digit',
                                  month: '2-digit',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700">
                                {item.cefr} • {item.ieltsBand}
                              </span>
                              <ChevronRight className="w-4 h-4 text-tg-hint" />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-tg-text pt-1 border-t border-slate-100">
                            <span>
                              Natija: <strong>{item.rawCorrect}/{item.totalQuestions}</strong> (
                              {item.weightedScore}/{item.maxWeightedScore} ball)
                            </span>
                            {item.phone && (
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                                <Phone className="w-3 h-3" />
                                {item.phone}
                              </span>
                            )}
                          </div>

                          {item.selectedCourseName && (
                            <div className="text-[11.5px] bg-emerald-50 text-emerald-900 px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {item.selectedCourseName} ({item.selectedSchedule})
                              </span>
                            </div>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}

              {/* ==================== TAB 2: GURUHLAR VA USTOZLAR ==================== */}
              {activeTab === 'courses' && (
                <>
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-tg-text">
                      Guruhlar va Ustozlar ({courses.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        hapticSelection();
                        setCourseForm(EMPTY_COURSE_FORM);
                        setShowCourseForm((prev) => !prev);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-tg-button text-tg-buttonText text-xs font-semibold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Yangi guruh
                    </button>
                  </div>

                  {showCourseForm && (
                    <form
                      onSubmit={handleSaveCourse}
                      className="bg-tg-sectionBg rounded-2xl p-4 border border-slate-200/80 space-y-3"
                    >
                      <h3 className="text-sm font-bold text-tg-text">
                        {courseForm.id ? 'Guruhni tahrirlash' : 'Yangi guruh qo‘shish'}
                      </h3>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-tg-hint mb-1">
                            CEFR daraja
                          </label>
                          <select
                            value={courseForm.level}
                            onChange={(e) =>
                              setCourseForm((p) => ({ ...p, level: e.target.value }))
                            }
                            className="w-full px-3 py-2 rounded-xl bg-tg-secondary text-tg-text text-xs font-semibold border border-slate-200/80"
                          >
                            {CEFR_LEVELS.map((lvl) => (
                              <option key={lvl} value={lvl}>
                                {lvl}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-tg-hint mb-1">
                            Bo‘sh joylar soni
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={courseForm.seats}
                            onChange={(e) =>
                              setCourseForm((p) => ({ ...p, seats: e.target.value }))
                            }
                            className="w-full px-3 py-2 rounded-xl bg-tg-secondary text-tg-text text-xs border border-slate-200/80"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-tg-hint mb-1">
                          Kurs nomi
                        </label>
                        <input
                          type="text"
                          required
                          value={courseForm.courseName}
                          onChange={(e) =>
                            setCourseForm((p) => ({
                              ...p,
                              courseName: e.target.value,
                            }))
                          }
                          placeholder="Masalan: Intermediate / Pre-IELTS (B2)"
                          className="w-full px-3 py-2 rounded-xl bg-tg-secondary text-tg-text text-xs border border-slate-200/80"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-tg-hint mb-1">
                          Ustoz ismi
                        </label>
                        <input
                          type="text"
                          required
                          value={courseForm.teacherName}
                          onChange={(e) =>
                            setCourseForm((p) => ({
                              ...p,
                              teacherName: e.target.value,
                            }))
                          }
                          placeholder="Masalan: Otabek Qodirov"
                          className="w-full px-3 py-2 rounded-xl bg-tg-secondary text-tg-text text-xs border border-slate-200/80"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-tg-hint mb-1">
                          Ustoz haqida ma&apos;lumot
                        </label>
                        <input
                          type="text"
                          value={courseForm.teacherInfo}
                          onChange={(e) =>
                            setCourseForm((p) => ({
                              ...p,
                              teacherInfo: e.target.value,
                            }))
                          }
                          placeholder="Masalan: 8 yillik tajriba • IELTS 8.5"
                          className="w-full px-3 py-2 rounded-xl bg-tg-secondary text-tg-text text-xs border border-slate-200/80"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-tg-hint mb-1">
                            Kunlar
                          </label>
                          <input
                            type="text"
                            required
                            value={courseForm.days}
                            onChange={(e) =>
                              setCourseForm((p) => ({ ...p, days: e.target.value }))
                            }
                            placeholder="Du / Chor / Jum"
                            className="w-full px-3 py-2 rounded-xl bg-tg-secondary text-tg-text text-xs border border-slate-200/80"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-tg-hint mb-1">
                            Vaqt
                          </label>
                          <input
                            type="text"
                            required
                            value={courseForm.time}
                            onChange={(e) =>
                              setCourseForm((p) => ({ ...p, time: e.target.value }))
                            }
                            placeholder="16:00 - 17:30"
                            className="w-full px-3 py-2 rounded-xl bg-tg-secondary text-tg-text text-xs border border-slate-200/80"
                          />
                        </div>
                      </div>

                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          disabled={isSavingCourse}
                          onClick={() => setShowCourseForm(false)}
                          className="flex-1 py-2.5 rounded-xl bg-tg-secondary text-tg-text text-xs font-semibold"
                        >
                          Bekor qilish
                        </button>
                        <button
                          type="submit"
                          disabled={isSavingCourse}
                          className="flex-1 py-2.5 rounded-xl bg-tg-button text-tg-buttonText text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                        >
                          {isSavingCourse && (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          )}
                          Saqlash
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="space-y-2.5">
                    {courses.map((course) => (
                      <div
                        key={course.id}
                        className="bg-tg-sectionBg rounded-2xl p-4 border border-slate-200/80 flex items-start justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-blue-50 text-blue-700">
                              {course.level}
                            </span>
                            <span className="text-sm font-bold text-tg-text">
                              {course.courseName}
                            </span>
                          </div>
                          <p className="text-xs text-tg-text font-medium">
                            Ustoz: {course.teacherName}
                          </p>
                          {course.teacherInfo && (
                            <p className="text-[11.5px] text-tg-hint">
                              {course.teacherInfo}
                            </p>
                          )}
                          <p className="text-xs text-tg-hint">
                            {course.days} • {course.time} •{' '}
                            <strong className="text-tg-text">
                              {course.seats} ta joy
                            </strong>
                          </p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={deletingCourseId === course.id}
                            onClick={() => handleEditCourse(course)}
                            className="p-2 rounded-lg bg-tg-secondary text-tg-hint hover:text-tg-text"
                            title="Tahrirlash"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingCourseId === course.id}
                            onClick={() => handleDeleteCourse(course.id)}
                            className="p-2 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 disabled:opacity-50"
                            title="O‘chirish"
                          >
                            {deletingCourseId === course.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* ==================== TAB 3: SAVOLLAR BAZASI ==================== */}
              {activeTab === 'questions' && (
                <>
                  {/* Stats Summary */}
                  <div className="bg-tg-sectionBg rounded-2xl p-4 border border-slate-200/80 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-sm font-bold text-tg-text">
                          Jami savollar: {questionStats.total} ta
                        </h2>
                        <p className="text-[11px] text-tg-hint">
                          Maxsus qo‘shilgan: {questionStats.custom} ta
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          hapticSelection();
                          setShowQuestionForm((prev) => !prev);
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-tg-button text-tg-buttonText text-xs font-semibold"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Savol qo‘shish
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="bg-tg-secondary rounded-xl p-2">
                        <p className="text-tg-hint text-[11px]">Tier 1 (A1–A2)</p>
                        <p className="font-bold text-tg-text">
                          {questionStats.byTier[1]}
                        </p>
                      </div>
                      <div className="bg-tg-secondary rounded-xl p-2">
                        <p className="text-tg-hint text-[11px]">Tier 2 (B1–B2)</p>
                        <p className="font-bold text-tg-text">
                          {questionStats.byTier[2]}
                        </p>
                      </div>
                      <div className="bg-tg-secondary rounded-xl p-2">
                        <p className="text-tg-hint text-[11px]">Tier 3 (B2–C1)</p>
                        <p className="font-bold text-tg-text">
                          {questionStats.byTier[3]}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="bg-blue-50/70 rounded-xl p-2 text-blue-900">
                        <span className="text-[11px]">Grammar: </span>
                        <strong>{questionStats.byCategory.Grammar}</strong>
                      </div>
                      <div className="bg-indigo-50/70 rounded-xl p-2 text-indigo-900">
                        <span className="text-[11px]">Vocabulary: </span>
                        <strong>{questionStats.byCategory.Vocabulary}</strong>
                      </div>
                      <div className="bg-emerald-50/70 rounded-xl p-2 text-emerald-900">
                        <span className="text-[11px]">Reading: </span>
                        <strong>{questionStats.byCategory.Reading}</strong>
                      </div>
                    </div>
                  </div>

                  {/* Add Question Form */}
                  {showQuestionForm && (
                    <form
                      onSubmit={handleAddQuestion}
                      className="bg-tg-sectionBg rounded-2xl p-4 border border-slate-200/80 space-y-3"
                    >
                      <h3 className="text-sm font-bold text-tg-text">
                        Yangi savol qo‘shish
                      </h3>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-tg-hint mb-1">
                            Qiyinlik darajasi
                          </label>
                          <select
                            value={questionForm.tier}
                            onChange={(e) =>
                              setQuestionForm((p) => ({
                                ...p,
                                tier: Number(e.target.value),
                              }))
                            }
                            className="w-full px-3 py-2 rounded-xl bg-tg-secondary text-tg-text text-xs font-semibold border border-slate-200/80"
                          >
                            <option value={1}>Tier 1 (A1–A2 • 1 ball)</option>
                            <option value={2}>Tier 2 (B1–B2 • 2 ball)</option>
                            <option value={3}>Tier 3 (B2–C1 • 3 ball)</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-tg-hint mb-1">
                            Bo‘lim
                          </label>
                          <select
                            value={questionForm.category}
                            onChange={(e) =>
                              setQuestionForm((p) => ({
                                ...p,
                                category: e.target.value,
                              }))
                            }
                            className="w-full px-3 py-2 rounded-xl bg-tg-secondary text-tg-text text-xs font-semibold border border-slate-200/80"
                          >
                            <option value="Grammar">Grammar</option>
                            <option value="Vocabulary">Vocabulary</option>
                            <option value="Reading">Reading</option>
                          </select>
                        </div>
                      </div>

                      {questionForm.category === 'Reading' && (
                        <div>
                          <label className="block text-[11px] font-semibold text-tg-hint mb-1">
                            Reading matni
                          </label>
                          <textarea
                            rows={3}
                            value={questionForm.passage}
                            onChange={(e) =>
                              setQuestionForm((p) => ({
                                ...p,
                                passage: e.target.value,
                              }))
                            }
                            placeholder="Matnni bu yerga kiriting..."
                            className="w-full px-3 py-2 rounded-xl bg-tg-secondary text-tg-text text-xs border border-slate-200/80"
                          />
                        </div>
                      )}

                      <div>
                        <label className="block text-[11px] font-semibold text-tg-hint mb-1">
                          Savol matni
                        </label>
                        <input
                          type="text"
                          required
                          value={questionForm.question}
                          onChange={(e) =>
                            setQuestionForm((p) => ({
                              ...p,
                              question: e.target.value,
                            }))
                          }
                          placeholder="English question text..."
                          className="w-full px-3 py-2 rounded-xl bg-tg-secondary text-tg-text text-xs border border-slate-200/80"
                        />
                      </div>

                      <div className="space-y-2">
                        <label className="block text-[11px] font-semibold text-tg-hint">
                          Variantlar (va to‘g‘ri javobni belgilang)
                        </label>
                        {[0, 1, 2, 3].map((idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <input
                              type="radio"
                              name="correctIndex"
                              checked={Number(questionForm.correctIndex) === idx}
                              onChange={() =>
                                setQuestionForm((p) => ({ ...p, correctIndex: idx }))
                              }
                              className="accent-emerald-600"
                            />
                            <input
                              type="text"
                              required
                              value={questionForm[`opt${idx}`]}
                              onChange={(e) =>
                                setQuestionForm((p) => ({
                                  ...p,
                                  [`opt${idx}`]: e.target.value,
                                }))
                              }
                              placeholder={`Variant ${['A', 'B', 'C', 'D'][idx]}`}
                              className="flex-1 px-3 py-2 rounded-xl bg-tg-secondary text-tg-text text-xs border border-slate-200/80"
                            />
                          </div>
                        ))}
                      </div>

                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          disabled={isSavingQuestion}
                          onClick={() => setShowQuestionForm(false)}
                          className="flex-1 py-2.5 rounded-xl bg-tg-secondary text-tg-text text-xs font-semibold"
                        >
                          Bekor qilish
                        </button>
                        <button
                          type="submit"
                          disabled={isSavingQuestion}
                          className="flex-1 py-2.5 rounded-xl bg-tg-button text-tg-buttonText text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                        >
                          {isSavingQuestion && (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          )}
                          Saqlash
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Question Filter */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {[
                      { id: 'ALL', label: 'Barchasi' },
                      { id: 'CUSTOM', label: 'Maxsus' },
                      { id: '1', label: 'Tier 1' },
                      { id: '2', label: 'Tier 2' },
                      { id: '3', label: 'Tier 3' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setQuestionFilterTier(f.id)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 transition ${
                          questionFilterTier === f.id
                            ? 'bg-tg-button text-tg-buttonText'
                            : 'bg-tg-sectionBg text-tg-hint border border-slate-200/80'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  {/* Questions List */}
                  <div className="space-y-2">
                    {filteredQuestions.map((q) => (
                      <div
                        key={q.id}
                        className="bg-tg-sectionBg rounded-xl p-3.5 border border-slate-200/80 flex items-start justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-tg-secondary text-tg-hint">
                              Tier {q.tier} • {q.category}
                            </span>
                            {q.isCustom && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                                Maxsus
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-medium text-tg-text leading-snug">
                            {q.question}
                          </p>
                          <p className="text-[11px] text-emerald-700 font-medium">
                            Javob: {q.options[q.correctIndex]}
                          </p>
                        </div>

                        {q.isCustom && (
                          <button
                            type="button"
                            disabled={deletingQuestionId === q.id}
                            onClick={() => handleDeleteQuestion(q.id)}
                            className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 shrink-0 disabled:opacity-50"
                            title="O‘chirish"
                          >
                            {deletingQuestionId === q.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </main>

      {/* Detailed Student Review Modal */}
      {selectedStudent && (
        <StudentReviewModal
          student={selectedStudent}
          onClose={() => setSelectedStudent(null)}
        />
      )}
    </div>
  );
}
