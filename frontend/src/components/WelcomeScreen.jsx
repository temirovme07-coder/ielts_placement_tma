import React, { useState } from 'react';
import {
  BookOpen,
  Clock,
  TrendingUp,
  ArrowRight,
  Shield,
  RotateCcw,
  Sparkles,
  UserCheck,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { hapticImpact, hapticSelection } from '../services/telegram.js';

export default function WelcomeScreen({
  tgUser,
  isAdmin,
  activeSession,
  isStarting = false,
  startError = '',
  onStartTest,
  onResumeTest,
  onOpenAdmin,
}) {
  const [fullName, setFullName] = useState(tgUser.fullName || '');
  const [error, setError] = useState('');
  const [previewAdminUnlocked, setPreviewAdminUnlocked] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isStarting) return;

    const trimmed = fullName.trim();
    if (trimmed.length < 3) {
      setError('Iltimos, ism va familiyangizni to‘liq kiriting (kamida 3 ta belgi).');
      hapticImpact('medium');
      return;
    }
    setError('');
    hapticImpact('medium');
    await onStartTest({
      fullName: trimmed,
      username: tgUser.username || '',
      userId: tgUser.id || `guest_${Date.now()}`,
    });
  };

  const canAccessAdmin = isAdmin || (tgUser.isPreview && previewAdminUnlocked);

  return (
    <div className="min-h-screen bg-tg-secondary flex flex-col justify-between px-4 py-6 safe-top safe-bottom">
      <div className="max-w-md w-full mx-auto space-y-5">
        {/* Hero Header */}
        <div className="bg-tg-sectionBg rounded-2xl p-6 shadow-sm border border-slate-200/70">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            IELTS &amp; English Placement
          </div>
          <h1 className="text-2xl font-bold text-tg-text tracking-tight leading-snug">
            Ingliz tili darajangizni aniqlang
          </h1>
          <p className="mt-2 text-sm text-tg-hint leading-relaxed">
            Xalqaro CEFR (A1–C1) va taxminiy IELTS darajangizni aniqlovchi tezkor
            diagnostik test. Natijaga ko‘ra sizga mos guruh va ustoz tavsiya etiladi.
          </p>

          {tgUser.username && (
            <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-tg-secondary text-xs text-tg-hint">
              <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>
                Telegram: <strong className="text-tg-text">{tgUser.username}</strong>
              </span>
            </div>
          )}
        </div>

        {/* Resume Banner if interrupted session exists */}
        {activeSession && activeSession.questions?.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-amber-900">
                  Yakunlanmagan test topildi
                </h2>
                <p className="text-xs text-amber-800 mt-0.5">
                  {activeSession.studentInfo?.fullName} •{' '}
                  {Object.keys(activeSession.answers || {}).length}/
                  {activeSession.questions.length} savol belgilangan
                </p>
              </div>
              <button
                type="button"
                disabled={isStarting}
                onClick={() => {
                  hapticImpact('light');
                  onResumeTest();
                }}
                className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 active:scale-[0.98] disabled:opacity-50 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Davom ettirish
              </button>
            </div>
          </div>
        )}

        {/* Brief Test Info Card */}
        <div className="bg-tg-sectionBg rounded-2xl p-5 shadow-sm border border-slate-200/70 space-y-3.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-tg-hint">
            Test haqida ma&apos;lumot
          </h2>
          <div className="grid grid-cols-1 gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-tg-text">30 ta savol</p>
                <p className="text-xs text-tg-hint">Grammar, Vocabulary, Reading</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-tg-text">20 daqiqa</p>
                <p className="text-xs text-tg-hint">
                  Vaqt tugaganda test avtomatik yakunlanadi
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <TrendingUp className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-tg-text">
                  Qiyinlashib boruvchi daraja (A1–C1)
                </p>
                <p className="text-xs text-tg-hint">
                  Oddiydan IELTS akademik darajasigacha
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Onboarding Form */}
        <form
          onSubmit={handleSubmit}
          className="bg-tg-sectionBg rounded-2xl p-5 shadow-sm border border-slate-200/70 space-y-4"
        >
          <div>
            <label
              htmlFor="fullName"
              className="block text-sm font-medium text-tg-text mb-1.5"
            >
              Ism va familiya
            </label>
            <input
              id="fullName"
              type="text"
              disabled={isStarting}
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                if (error) setError('');
              }}
              placeholder="Masalan: Azizbek Karimov"
              className="w-full px-4 py-3 rounded-xl bg-tg-secondary text-tg-text placeholder-tg-hint text-sm border border-slate-200/80 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 disabled:opacity-60 transition"
              autoComplete="name"
            />
            {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
          </div>

          {startError && (
            <div className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{startError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isStarting}
            className="w-full py-3.5 px-5 rounded-xl bg-tg-button text-tg-buttonText font-semibold text-sm flex items-center justify-center gap-2 shadow-sm hover:opacity-95 active:scale-[0.99] disabled:opacity-60 transition"
          >
            {isStarting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Savollar tayyorlanmoqda...</span>
              </>
            ) : (
              <>
                <span>Testni boshlash</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      </div>

      {/* Subtle Admin Access Footer */}
      <div className="max-w-md w-full mx-auto pt-6 pb-2 flex flex-col items-center gap-2">
        {canAccessAdmin && (
          <button
            type="button"
            disabled={isStarting}
            onClick={() => {
              hapticSelection();
              onOpenAdmin();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-800 text-white text-xs font-medium shadow-sm hover:bg-slate-700 disabled:opacity-50 transition"
          >
            <Shield className="w-3.5 h-3.5" />
            Admin Panelni ochish
          </button>
        )}

        {tgUser.isPreview && !isAdmin && (
          <button
            type="button"
            onClick={() => {
              hapticSelection();
              setPreviewAdminUnlocked((prev) => !prev);
            }}
            className="text-[11px] text-tg-hint/70 hover:text-tg-text transition py-1 px-2"
          >
            {previewAdminUnlocked
              ? 'Demo Admin rejimi: Yoqilgan'
              : 'Preview rejim • Demo Admin'}
          </button>
        )}
      </div>
    </div>
  );
}
