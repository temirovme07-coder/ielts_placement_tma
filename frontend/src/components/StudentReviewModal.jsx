import React from 'react';
import { X, CheckCircle2, XCircle, MinusCircle } from 'lucide-react';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export default function StudentReviewModal({ student, onClose }) {
  if (!student) return null;

  const reviewItems = student.reviewItems || [];

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4">
      <div className="bg-tg-sectionBg w-full max-w-lg max-h-[92vh] rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-200/80 flex items-start justify-between gap-3 bg-tg-sectionBg">
          <div>
            <h2 className="text-base font-bold text-tg-text">
              {student.studentName}
            </h2>
            <p className="text-xs text-tg-hint mt-0.5">
              {student.username ? `${student.username} • ` : ''}
              {student.rawCorrect}/{student.totalQuestions} to‘g‘ri •{' '}
              {student.weightedScore}/{student.maxWeightedScore} ball •{' '}
              <strong>{student.cefr}</strong> (IELTS {student.ieltsBand})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-tg-secondary text-tg-hint hover:text-tg-text"
            aria-label="Yopish"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Questions Review List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-tg-secondary/60">
          {reviewItems.length === 0 ? (
            <p className="text-xs text-tg-hint text-center py-8">
              Savollar tafsiloti mavjud emas.
            </p>
          ) : (
            reviewItems.map((item) => {
              const isUnanswered = item.selectedIndex === null;
              return (
                <div
                  key={`${item.id}_${item.index}`}
                  className={`rounded-xl p-4 border bg-tg-sectionBg space-y-2.5 ${
                    item.isCorrect
                      ? 'border-emerald-200'
                      : 'border-red-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-tg-secondary text-tg-hint">
                      #{item.index} • Tier {item.tier} ({item.weight} ball) •{' '}
                      {item.category}
                    </span>

                    {item.isCorrect ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" />
                        To‘g‘ri
                      </span>
                    ) : isUnanswered ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700">
                        <MinusCircle className="w-4 h-4" />
                        Belgilanmagan
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-red-600">
                        <XCircle className="w-4 h-4" />
                        Xato
                      </span>
                    )}
                  </div>

                  {item.passage && (
                    <details className="text-[11.5px] text-tg-hint bg-tg-secondary/70 rounded-lg p-2.5">
                      <summary className="font-semibold text-tg-text cursor-pointer">
                        Reading matnini ko‘rish
                      </summary>
                      <p className="mt-1.5 leading-relaxed">{item.passage}</p>
                    </details>
                  )}

                  <p className="text-sm font-semibold text-tg-text leading-snug">
                    {item.question}
                  </p>

                  <div className="space-y-1.5">
                    {item.options.map((opt, optIdx) => {
                      const isCorrectOption = optIdx === item.correctIndex;
                      const isStudentPick = optIdx === item.selectedIndex;

                      let styleClass =
                        'bg-tg-secondary/50 border-slate-200/70 text-tg-text';
                      if (isCorrectOption) {
                        styleClass =
                          'bg-emerald-50 border-emerald-400 text-emerald-950 font-semibold';
                      } else if (isStudentPick && !item.isCorrect) {
                        styleClass =
                          'bg-red-50 border-red-400 text-red-900 font-medium';
                      }

                      return (
                        <div
                          key={optIdx}
                          className={`text-xs px-3 py-2 rounded-lg border flex items-center justify-between gap-2 ${styleClass}`}
                        >
                          <span>
                            <strong>{OPTION_LETTERS[optIdx]}.</strong> {opt}
                          </span>
                          <div className="shrink-0 flex items-center gap-1">
                            {isStudentPick && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-white">
                                Talaba tanlovi
                              </span>
                            )}
                            {isCorrectOption && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-600 text-white">
                                To‘g‘ri javob
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
