import React, { useState, useMemo } from 'react';
import {
  Award,
  CheckCircle2,
  Phone,
  Calendar,
  Clock,
  Users,
  User,
  Sparkles,
  RotateCcw,
  Lock,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { formatUzPhone, isValidUzPhone } from '../utils/scoring.js';
import {
  hapticSelection,
  hapticImpact,
  hapticNotification,
  closeTelegramApp,
  isInsideTelegram,
} from '../services/telegram.js';

export default function ResultScreen({
  resultRecord,
  courses,
  coursesLoading = false,
  coursesError = '',
  onRetryCourses,
  onBookCourse,
  onRetakeTest,
}) {
  const [phone, setPhone] = useState(resultRecord.phone || '+998 ');
  const [formError, setFormError] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState(
    resultRecord.selectedCourseId || ''
  );
  const [showAllCourses, setShowAllCourses] = useState(false);
  const [isBooking, setIsBooking] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(Boolean(resultRecord.bookedAt));

  const recommendedCourses = useMemo(
    () => courses.filter((c) => c.level === resultRecord.cefr),
    [courses, resultRecord.cefr]
  );

  const displayedCourses = useMemo(() => {
    if (showAllCourses || recommendedCourses.length === 0) {
      return courses;
    }
    return recommendedCourses;
  }, [courses, recommendedCourses, showAllCourses]);

  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) || null,
    [courses, selectedCourseId]
  );

  const handlePhoneChange = (e) => {
    const formatted = formatUzPhone(e.target.value);
    setPhone(formatted);
    if (formError) setFormError('');
  };

  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    if (isBooking) return;

    if (!isValidUzPhone(phone)) {
      setFormError('Iltimos, telefon raqamini to‘liq kiriting: +998 XX XXX XX XX');
      hapticImpact('medium');
      return;
    }
    if (!selectedCourse) {
      setFormError('Iltimos, ro‘yxatdan mos guruhni tanlang.');
      hapticImpact('medium');
      return;
    }

    setIsBooking(true);
    setFormError('');

    try {
      await onBookCourse(resultRecord.id, {
        phone: phone.trim(),
        selectedCourseId: selectedCourse.id,
        selectedCourseName: selectedCourse.courseName,
        selectedTeacher: selectedCourse.teacherName,
        selectedSchedule: `${selectedCourse.days} • ${selectedCourse.time}`,
        bookedAt: new Date().toISOString(),
      });
      hapticNotification('success');
      setIsSubmitted(true);
    } catch (err) {
      hapticNotification('error');
      setFormError(
        err?.message || 'Arizani yuborishda xatolik yuz berdi. Qayta urinib ko‘ring.'
      );
    } finally {
      setIsBooking(false);
    }
  };

  const categoryRows = [
    { label: 'Grammar', value: resultRecord.categoryBreakdown?.Grammar ?? 0, color: 'bg-blue-600' },
    { label: 'Vocabulary', value: resultRecord.categoryBreakdown?.Vocabulary ?? 0, color: 'bg-indigo-600' },
    { label: 'Reading', value: resultRecord.categoryBreakdown?.Reading ?? 0, color: 'bg-emerald-600' },
  ];

  return (
    <div className="min-h-screen bg-tg-secondary px-4 py-6 safe-top safe-bottom">
      <div className="max-w-md w-full mx-auto space-y-5">
        {/* Overall Score & CEFR Card (Anti-cheat: No per-question breakdown) */}
        <div className="bg-tg-sectionBg rounded-2xl p-6 shadow-sm border border-slate-200/80 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-tg-hint">
                {resultRecord.studentName}
              </p>
              <h1 className="text-xl font-bold text-tg-text mt-0.5">
                Sizning natijangiz
              </h1>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Award className="w-6 h-6" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-tg-secondary p-3.5">
              <p className="text-[11px] font-medium text-tg-hint uppercase tracking-wide">
                CEFR daraja
              </p>
              <p className="text-2xl font-extrabold text-tg-text mt-0.5">
                {resultRecord.cefr}
              </p>
              <p className="text-xs font-medium text-tg-link mt-0.5">
                {resultRecord.courseName}
              </p>
            </div>

            <div className="rounded-xl bg-tg-secondary p-3.5">
              <p className="text-[11px] font-medium text-tg-hint uppercase tracking-wide">
                Taxminiy IELTS
              </p>
              <p className="text-2xl font-extrabold text-emerald-600 mt-0.5">
                {resultRecord.ieltsBand}
              </p>
              <p className="text-xs text-tg-hint mt-0.5">
                {resultRecord.rawCorrect}/{resultRecord.totalQuestions} to‘g‘ri •{' '}
                {resultRecord.weightedScore}/{resultRecord.maxWeightedScore} ball
              </p>
            </div>
          </div>

          <p className="text-xs text-tg-hint leading-relaxed">
            {resultRecord.summaryUz}
          </p>

          {/* Category Percentages */}
          <div className="pt-2 border-t border-slate-200/70 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-tg-hint">
              Bo‘limlar bo‘yicha ko‘rsatkich
            </h2>
            {categoryRows.map((cat) => (
              <div key={cat.label} className="space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-tg-text">{cat.label}</span>
                  <span className="text-tg-hint">{cat.value}%</span>
                </div>
                <div className="w-full h-2 bg-tg-secondary rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${cat.color}`}
                    style={{ width: `${cat.value}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Anti-cheat privacy notice */}
          <div className="flex items-center gap-2 text-[11px] text-tg-hint bg-tg-secondary/80 px-3 py-2 rounded-xl">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>
              Test xavfsizligi uchun savollar bo‘yicha batafsil tahlil faqat ustoz
              bilan suhbatda ko‘rsatiladi.
            </span>
          </div>
        </div>

        {/* Booking Confirmation OR Lead Capture Form */}
        {isSubmitted ? (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 shadow-sm space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-emerald-950">
                Arizangiz qabul qilindi!
              </h2>
              <p className="text-xs text-emerald-800 mt-1.5 leading-relaxed">
                Administratorimiz tez orada <strong>{phone}</strong> raqamiga
                bog‘lanib, birinchi sinov darsingizni tasdiqlaydi.
              </p>
            </div>

            {selectedCourse && (
              <div className="bg-white/80 rounded-xl p-3.5 text-left text-xs space-y-1 border border-emerald-200/80">
                <p className="font-bold text-slate-900">
                  {selectedCourse.courseName}
                </p>
                <p className="text-slate-600">
                  Ustoz: {selectedCourse.teacherName}
                </p>
                <p className="text-slate-600">
                  Jadval: {selectedCourse.days} • {selectedCourse.time}
                </p>
              </div>
            )}

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  hapticSelection();
                  onRetakeTest();
                }}
                className="flex-1 py-3 px-4 rounded-xl bg-white border border-emerald-200 text-emerald-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Qayta topshirish
              </button>
              {isInsideTelegram() && (
                <button
                  type="button"
                  onClick={closeTelegramApp}
                  className="flex-1 py-3 px-4 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                >
                  Yopish
                </button>
              )}
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleBookingSubmit}
            className="bg-tg-sectionBg rounded-2xl p-5 shadow-sm border border-slate-200/80 space-y-4"
          >
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-tg-link mb-1">
                <Sparkles className="w-3.5 h-3.5" />
                Sizning darajangizga mos guruhlar ({resultRecord.cefr})
              </div>
              <h2 className="text-base font-bold text-tg-text">
                Bepul sinov darsiga yoziling
              </h2>
            </div>

            {/* Phone Input */}
            <div>
              <label
                htmlFor="uzPhone"
                className="block text-xs font-semibold text-tg-text mb-1.5"
              >
                Telefon raqamingiz
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-tg-hint absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="uzPhone"
                  type="tel"
                  inputMode="numeric"
                  disabled={isBooking}
                  value={phone}
                  onChange={handlePhoneChange}
                  placeholder="+998 90 123 45 67"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-tg-secondary text-tg-text text-sm font-medium border border-slate-200/80 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 disabled:opacity-60"
                />
              </div>
            </div>

            {/* Recommended Course List */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-tg-text">
                  Guruhni tanlang
                </span>
                {recommendedCourses.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      hapticSelection();
                      setShowAllCourses((prev) => !prev);
                    }}
                    className="text-[11px] font-medium text-tg-link hover:underline"
                  >
                    {showAllCourses
                      ? `Faqat ${resultRecord.cefr} guruhlar`
                      : 'Barcha guruhlarni ko‘rish'}
                  </button>
                )}
              </div>

              {coursesLoading ? (
                <div className="flex items-center justify-center gap-2 py-6 text-xs text-tg-hint bg-tg-secondary rounded-xl">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                  <span>Guruhlar yuklanmoqda...</span>
                </div>
              ) : coursesError ? (
                <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 space-y-2">
                  <div className="flex items-start gap-2 text-xs text-red-700">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{coursesError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={onRetryCourses}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 underline"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Qayta yuklash
                  </button>
                </div>
              ) : displayedCourses.length === 0 ? (
                <p className="text-xs text-tg-hint bg-tg-secondary rounded-xl p-3">
                  Hozircha guruhlar mavjud emas. Admin panel orqali guruh qo‘shing.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {displayedCourses.map((course) => {
                    const isSelected = selectedCourseId === course.id;
                    const isRecommended = course.level === resultRecord.cefr;
                    const isFull = Number(course.seats) <= 0;

                    return (
                      <button
                        key={course.id}
                        type="button"
                        disabled={isFull || isBooking}
                        onClick={() => {
                          hapticSelection();
                          setSelectedCourseId(course.id);
                          if (formError) setFormError('');
                        }}
                        className={`w-full text-left p-4 rounded-xl border transition space-y-2 ${
                          isFull
                            ? 'opacity-50 cursor-not-allowed bg-tg-secondary border-slate-200'
                            : isSelected
                            ? 'border-blue-600 bg-blue-50/80 ring-1 ring-blue-600/30'
                            : 'border-slate-200/80 bg-tg-secondary/60 hover:bg-tg-secondary'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-sm font-bold text-tg-text">
                                {course.courseName}
                              </span>
                              {isRecommended && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                  Tavsiya etiladi
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-tg-text font-medium mt-1 inline-flex items-center gap-1">
                              <User className="w-3.5 h-3.5 text-tg-hint" />
                              Ustoz: {course.teacherName}
                            </p>
                          </div>

                          <span
                            className={`shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-lg inline-flex items-center gap-1 ${
                              isFull
                                ? 'bg-red-100 text-red-700'
                                : 'bg-white text-slate-700 border border-slate-200'
                            }`}
                          >
                            <Users className="w-3 h-3" />
                            {isFull ? 'Joy yo‘q' : `${course.seats} ta joy`}
                          </span>
                        </div>

                        {course.teacherInfo && (
                          <p className="text-[11.5px] text-tg-hint leading-relaxed">
                            {course.teacherInfo}
                          </p>
                        )}

                        <div className="flex items-center gap-3 text-xs text-tg-text pt-1">
                          <span className="inline-flex items-center gap-1 font-medium">
                            <Calendar className="w-3.5 h-3.5 text-blue-600" />
                            {course.days}
                          </span>
                          <span className="inline-flex items-center gap-1 font-medium">
                            <Clock className="w-3.5 h-3.5 text-blue-600" />
                            {course.time}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {formError && (
              <div className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isBooking || coursesLoading}
              className="w-full py-3.5 px-5 rounded-xl bg-tg-button text-tg-buttonText font-semibold text-sm flex items-center justify-center gap-2 shadow-sm hover:opacity-95 active:scale-[0.99] disabled:opacity-60 transition"
            >
              {isBooking ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Yuborilmoqda...</span>
                </>
              ) : (
                <span>Kursga yozilish</span>
              )}
            </button>

            <button
              type="button"
              disabled={isBooking}
              onClick={() => {
                hapticSelection();
                onRetakeTest();
              }}
              className="w-full py-2.5 text-xs font-medium text-tg-hint hover:text-tg-text disabled:opacity-50 transition"
            >
              Testni qaytadan topshirish
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
