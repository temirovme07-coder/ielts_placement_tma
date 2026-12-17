import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Clock,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { storage } from '../services/storage.js';
import { hapticSelection, hapticImpact, hapticNotification } from '../services/telegram.js';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

const TIER_LABELS = {
  1: 'Tier 1 • A1–A2',
  2: 'Tier 2 • B1–B2',
  3: 'Tier 3 • B2–C1',
};

function formatTimer(seconds) {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function QuizScreen({
  studentInfo,
  questions,
  initialAnswers = {},
  initialIndex = 0,
  initialRemainingSeconds,
  isSubmitting = false,
  submitError = '',
  onFinish,
}) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [answers, setAnswers] = useState(initialAnswers);
  const [remainingSeconds, setRemainingSeconds] = useState(initialRemainingSeconds);
  const [isPassageOpen, setIsPassageOpen] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const hasSubmittedRef = useRef(false);
  const answersRef = useRef(answers);
  const remainingRef = useRef(remainingSeconds);
  const currentIndexRef = useRef(currentIndex);

  answersRef.current = answers;
  remainingRef.current = remainingSeconds;
  currentIndexRef.current = currentIndex;

  const currentQuestion = questions[currentIndex];
  const totalQuestions = questions.length;
  const answeredCount = Object.keys(answers).length;
  const progressPercent = Math.round(((currentIndex + 1) / totalQuestions) * 100);

  const submitQuiz = useCallback(
    async (timedOut = false) => {
      if (hasSubmittedRef.current || isSubmitting) return;
      hasSubmittedRef.current = true;
      hapticNotification(timedOut ? 'warning' : 'success');
      try {
        await onFinish(answersRef.current, timedOut);
      } catch {
        // Allow retry if async persistence failed
        hasSubmittedRef.current = false;
      }
    },
    [onFinish, isSubmitting]
  );

  // Countdown timer
  useEffect(() => {
    if (remainingSeconds <= 0) {
      submitQuiz(true);
      return undefined;
    }

    const interval = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setTimeout(() => submitQuiz(true), 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [submitQuiz]);

  // Auto-save active session to localStorage on answer, navigation, every 5s, and unload
  useEffect(() => {
    storage.saveActiveSession({
      studentInfo,
      questions,
      answers,
      currentIndex,
      remainingSeconds,
    });
  }, [studentInfo, questions, answers, currentIndex]);

  useEffect(() => {
    const saveTimer = setInterval(() => {
      if (!hasSubmittedRef.current) {
        storage.saveActiveSession({
          studentInfo,
          questions,
          answers: answersRef.current,
          currentIndex: currentIndexRef.current,
          remainingSeconds: remainingRef.current,
        });
      }
    }, 5000);

    const handleBeforeUnload = () => {
      if (!hasSubmittedRef.current) {
        storage.saveActiveSession({
          studentInfo,
          questions,
          answers: answersRef.current,
          currentIndex: currentIndexRef.current,
          remainingSeconds: remainingRef.current,
        });
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      clearInterval(saveTimer);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [studentInfo, questions]);

  useEffect(() => {
    setIsPassageOpen(false);
  }, [currentIndex]);

  const handleSelectOption = (optionIdx) => {
    if (isSubmitting) return;
    hapticSelection();
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: optionIdx,
    }));
  };

  const handleNext = () => {
    if (isSubmitting) return;
    if (currentIndex < totalQuestions - 1) {
      hapticImpact('light');
      setCurrentIndex((prev) => prev + 1);
    } else {
      handleAttemptFinish();
    }
  };

  const handlePrev = () => {
    if (isSubmitting) return;
    if (currentIndex > 0) {
      hapticImpact('light');
      setCurrentIndex((prev) => prev - 1);
    }
  };

  const handleAttemptFinish = () => {
    if (isSubmitting) return;
    if (answeredCount < totalQuestions && remainingSeconds > 0) {
      hapticImpact('medium');
      setShowConfirmModal(true);
    } else {
      submitQuiz(remainingSeconds <= 0);
    }
  };

  if (!currentQuestion) return null;

  const isLowTime = remainingSeconds <= 120;
  const selectedOption = answers[currentQuestion.id];

  return (
    <div className="min-h-screen bg-tg-secondary flex flex-col justify-between safe-top safe-bottom">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-20 bg-tg-sectionBg/95 backdrop-blur border-b border-slate-200/80 px-4 py-3">
        <div className="max-w-md mx-auto space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-tg-text">
                {currentIndex + 1}/{totalQuestions}
              </span>
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-tg-secondary text-tg-hint">
                {TIER_LABELS[currentQuestion.tier]} • {currentQuestion.category}
              </span>
            </div>

            <div
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold tabular-nums transition ${
                isLowTime
                  ? 'bg-red-100 text-red-700 animate-pulse'
                  : 'bg-blue-50 text-blue-700'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              {formatTimer(remainingSeconds)}
            </div>
          </div>

          {/* Smooth Progress Bar */}
          <div className="w-full h-2 bg-tg-secondary rounded-full overflow-hidden">
            <div
              className="h-full bg-tg-button rounded-full transition-all duration-300 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </header>

      {/* Main Question Body */}
      <main className="flex-1 px-4 py-5">
        <div className="max-w-md mx-auto space-y-4">
          {/* Submission Error Banner with Retry */}
          {submitError && (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-start gap-2 text-xs text-red-800">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{submitError}</span>
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => submitQuiz(remainingSeconds <= 0)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Qayta yuborish
              </button>
            </div>
          )}

          {/* Collapsible Reading Passage Accordion */}
          {currentQuestion.passage && (
            <div className="bg-tg-sectionBg rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  hapticSelection();
                  setIsPassageOpen((prev) => !prev);
                }}
                className="w-full px-4 py-3 flex items-center justify-between text-left bg-blue-50/60 hover:bg-blue-50 transition"
              >
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700">
                  <BookOpen className="w-4 h-4" />
                  {isPassageOpen ? 'Matnni yopish' : 'Matnni ochish'}
                </span>
                {isPassageOpen ? (
                  <ChevronUp className="w-4 h-4 text-blue-700" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-blue-700" />
                )}
              </button>

              <div className={`accordion-content ${isPassageOpen ? 'open' : ''}`}>
                <div className="accordion-inner">
                  <div className="px-4 py-3.5 border-t border-slate-200/70 text-[13.5px] leading-relaxed text-tg-text bg-tg-sectionBg max-h-60 overflow-y-auto">
                    {currentQuestion.passage}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Question Card */}
          <div className="bg-tg-sectionBg rounded-2xl p-5 shadow-sm border border-slate-200/80 space-y-4">
            <p className="text-base font-semibold text-tg-text leading-relaxed">
              {currentQuestion.question}
            </p>

            {/* 4 Options */}
            <div className="space-y-2.5">
              {currentQuestion.options.map((optionText, idx) => {
                const isSelected = selectedOption === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleSelectOption(idx)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-start gap-3 active:scale-[0.99] disabled:opacity-60 ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/90 ring-1 ring-blue-600/30 shadow-sm'
                        : 'border-slate-200/80 bg-tg-secondary/60 hover:bg-tg-secondary'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 transition ${
                        isSelected
                          ? 'bg-tg-button text-tg-buttonText'
                          : 'bg-tg-sectionBg text-tg-hint border border-slate-200'
                      }`}
                    >
                      {OPTION_LETTERS[idx]}
                    </span>
                    <span
                      className={`text-sm leading-snug pt-0.5 ${
                        isSelected ? 'font-semibold text-slate-900' : 'text-tg-text'
                      }`}
                    >
                      {optionText}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Subtle status indicator */}
          <div className="flex items-center justify-between text-xs text-tg-hint px-1">
            <span>Belgilangan: {answeredCount} / {totalQuestions}</span>
            {answeredCount > 0 && currentIndex < totalQuestions - 1 && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleAttemptFinish}
                className="text-tg-link font-medium hover:underline disabled:opacity-50"
              >
                Muddatidan oldin yakunlash
              </button>
            )}
          </div>
        </div>
      </main>

      {/* Bottom Navigation Bar */}
      <footer className="sticky bottom-0 z-20 bg-tg-sectionBg/95 backdrop-blur border-t border-slate-200/80 px-4 py-3 safe-bottom">
        <div className="max-w-md mx-auto flex items-center gap-3">
          <button
            type="button"
            onClick={handlePrev}
            disabled={currentIndex === 0 || isSubmitting}
            className="px-4 py-3 rounded-xl border border-slate-200 bg-tg-secondary text-tg-text text-sm font-semibold inline-flex items-center gap-1 disabled:opacity-40 active:scale-[0.98] transition"
          >
            <ChevronLeft className="w-4 h-4" />
            Oldingi
          </button>

          {currentIndex < totalQuestions - 1 ? (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleNext}
              className="flex-1 py-3 px-5 rounded-xl bg-tg-button text-tg-buttonText text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm hover:opacity-95 active:scale-[0.99] disabled:opacity-60 transition"
            >
              <span>Keyingi</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleAttemptFinish}
              className="flex-1 py-3 px-5 rounded-xl bg-emerald-600 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-60 transition"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saqlanmoqda...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Testni yakunlash</span>
                </>
              )}
            </button>
          )}
        </div>
      </footer>

      {/* Submitting Overlay */}
      {isSubmitting && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-tg-sectionBg rounded-2xl px-6 py-5 shadow-xl flex items-center gap-3">
            <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
            <span className="text-sm font-semibold text-tg-text">
              Natija hisoblanmoqda va saqlanmoqda...
            </span>
          </div>
        </div>
      )}

      {/* Confirm Incomplete Finish Modal */}
      {showConfirmModal && !isSubmitting && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-4">
          <div className="bg-tg-sectionBg w-full max-w-sm rounded-2xl p-5 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-tg-text">
                  Testni yakunlaysizmi?
                </h3>
                <p className="text-xs text-tg-hint mt-1 leading-relaxed">
                  Siz {totalQuestions} ta savoldan{' '}
                  <strong>{totalQuestions - answeredCount} tasiga</strong> hali
                  javob belgilamadingiz. Baribir yakunlashni xohlaysizmi?
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-tg-secondary text-tg-text text-sm font-semibold"
              >
                Qaytish
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowConfirmModal(false);
                  submitQuiz(false);
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
              >
                Ha, yakunlash
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
