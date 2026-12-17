// Tier weights: Tier 1 = 1 pt, Tier 2 = 2 pts, Tier 3 = 3 pts (10*1 + 10*2 + 10*3 = 60 max)
export const TIER_WEIGHTS = {
  1: 1,
  2: 2,
  3: 3,
};

export const MAX_WEIGHTED_SCORE = 60;

/**
 * Maps weighted score (0-60) to CEFR level, Course Name, and Estimated IELTS Band.
 */
export function mapScoreToLevel(weightedScore) {
  if (weightedScore >= 50) {
    return {
      cefr: 'C1',
      courseName: 'Upper-Intermediate / IELTS',
      ieltsBand: '7.0 - 8.0',
      badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      summaryUz:
        'Ajoyib natija! Siz murakkab akademik matnlar va yuqori darajadagi grammatik tuzilmalarni erkin tushunasiz.',
    };
  }
  if (weightedScore >= 39) {
    return {
      cefr: 'B2',
      courseName: 'Intermediate',
      ieltsBand: '5.5 - 6.5',
      badgeColor: 'bg-blue-100 text-blue-800 border-blue-200',
      summaryUz:
        'Yaxshi daraja! Siz ingliz tilida mustaqil muloqot qila olasiz va IELTS tayyorgarligini boshlashga tayyorsiz.',
    };
  }
  if (weightedScore >= 27) {
    return {
      cefr: 'B1',
      courseName: 'Pre-Intermediate',
      ieltsBand: '5.0 - 5.5',
      badgeColor: 'bg-indigo-100 text-indigo-800 border-indigo-200',
      summaryUz:
        'O‘rta bosqich! Kundalik vaziyatlarda fikringizni bildira olasiz, akademik lug‘at va grammatikani kuchaytirish tavsiya etiladi.',
    };
  }
  if (weightedScore >= 15) {
    return {
      cefr: 'A2',
      courseName: 'Elementary',
      ieltsBand: '4.0 - 4.5',
      badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
      summaryUz:
        'Boshlang‘ichdan yuqori daraja! Asosiy tushunchalar bor, endi tizimli grammatika va nutq amaliyoti zarur.',
    };
  }
  return {
    cefr: 'A1',
    courseName: 'Beginner',
    ieltsBand: '3.0 - 3.5',
    badgeColor: 'bg-slate-100 text-slate-800 border-slate-200',
    summaryUz:
      'Boshlang‘ich bosqich! Ingliz tilini mustahkam poydevor bilan noldan o‘rganish uchun ayni muddao.',
  };
}

/**
 * Computes raw score, weighted score, category percentages, level mapping,
 * and per-question audit log (stored for Admin review, hidden from student UI).
 */
export function evaluateQuizResults(questions, answersMap) {
  let rawCorrect = 0;
  let weightedScore = 0;
  let maxPossibleWeighted = 0;

  const categories = {
    Grammar: { correct: 0, total: 0 },
    Vocabulary: { correct: 0, total: 0 },
    Reading: { correct: 0, total: 0 },
  };

  const reviewItems = questions.map((q, index) => {
    const selectedIndex =
      typeof answersMap[q.id] === 'number' ? answersMap[q.id] : null;
    const isCorrect = selectedIndex === q.correctIndex;
    const weight = TIER_WEIGHTS[q.tier] || 1;

    maxPossibleWeighted += weight;

    if (!categories[q.category]) {
      categories[q.category] = { correct: 0, total: 0 };
    }
    categories[q.category].total += 1;

    if (isCorrect) {
      rawCorrect += 1;
      weightedScore += weight;
      categories[q.category].correct += 1;
    }

    return {
      index: index + 1,
      id: q.id,
      tier: q.tier,
      category: q.category,
      passage: q.passage || null,
      question: q.question,
      options: q.options,
      correctIndex: q.correctIndex,
      selectedIndex,
      isCorrect,
      weight,
    };
  });

  const categoryBreakdown = {
    Grammar:
      categories.Grammar.total > 0
        ? Math.round((categories.Grammar.correct / categories.Grammar.total) * 100)
        : 0,
    Vocabulary:
      categories.Vocabulary.total > 0
        ? Math.round((categories.Vocabulary.correct / categories.Vocabulary.total) * 100)
        : 0,
    Reading:
      categories.Reading.total > 0
        ? Math.round((categories.Reading.correct / categories.Reading.total) * 100)
        : 0,
  };

  const levelInfo = mapScoreToLevel(weightedScore);

  return {
    rawCorrect,
    totalQuestions: questions.length,
    weightedScore,
    maxWeightedScore: maxPossibleWeighted || MAX_WEIGHTED_SCORE,
    categoryBreakdown,
    categoryCounts: categories,
    cefr: levelInfo.cefr,
    courseName: levelInfo.courseName,
    ieltsBand: levelInfo.ieltsBand,
    badgeColor: levelInfo.badgeColor,
    summaryUz: levelInfo.summaryUz,
    reviewItems,
  };
}

/**
 * Formats user input into +998 XX XXX XX XX
 */
export function formatUzPhone(input) {
  const digits = input.replace(/\D/g, '');
  let body = digits;

  if (body.startsWith('998')) {
    body = body.slice(3);
  }
  body = body.slice(0, 9);

  let formatted = '+998';
  if (body.length > 0) formatted += ' ' + body.slice(0, 2);
  if (body.length > 2) formatted += ' ' + body.slice(2, 5);
  if (body.length > 5) formatted += ' ' + body.slice(5, 7);
  if (body.length > 7) formatted += ' ' + body.slice(7, 9);

  return formatted;
}

/**
 * Validates Uzbek phone number: +998 XX XXX XX XX (exact 9 subscriber digits)
 */
export function isValidUzPhone(phone) {
  return /^\+998 \d{2} \d{3} \d{2} \d{2}$/.test(phone.trim());
}
