import { storage } from '../services/storage.js';

export const QUIZ_DURATION_SECONDS = 20 * 60; // 1200 seconds (20 minutes)
const QUESTIONS_PER_TIER = 10;

/**
 * Fisher-Yates shuffle (non-mutating)
 */
export function shuffleArray(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Shuffles the 4 options of a question and updates correctIndex accordingly.
 */
function shuffleQuestionOptions(question) {
  const indexedOptions = question.options.map((text, idx) => ({
    text,
    isCorrect: idx === question.correctIndex,
  }));

  const shuffled = shuffleArray(indexedOptions);
  const newCorrectIndex = shuffled.findIndex((opt) => opt.isCorrect);

  return {
    ...question,
    options: shuffled.map((opt) => opt.text),
    correctIndex: newCorrectIndex,
  };
}

/**
 * Picks `count` unique questions from a tier pool, prioritizing unseen question IDs.
 * If unseen pool is smaller than `count`, resets that tier's seen tracking cleanly
 * and fills the rest from shuffled seen questions without duplicating any question.
 */
function pickTierQuestions(tierQuestions, usedIdSet, count) {
  const unseen = shuffleArray(tierQuestions.filter((q) => !usedIdSet.has(q.id)));

  if (unseen.length >= count) {
    return {
      picked: unseen.slice(0, count),
      resetTierIds: false,
    };
  }

  // Take all unseen first, then fill remainder from previously seen questions in this tier
  const seen = shuffleArray(tierQuestions.filter((q) => usedIdSet.has(q.id)));
  const needed = count - unseen.length;
  const picked = shuffleArray([...unseen, ...seen.slice(0, needed)]);

  return {
    picked,
    resetTierIds: true,
  };
}

/**
 * Builds a progressive 30-question placement test:
 * - 10 questions from Tier 1 (A1-A2)
 * - 10 questions from Tier 2 (B1-B2)
 * - 10 questions from Tier 3 (B2-C1/IELTS)
 * Each tier's order is shuffled and each question's 4 options are shuffled.
 */
export function buildProgressiveQuiz() {
  const allQuestions = storage.getAllQuestions();
  const usedIds = storage.getUsedQuestionIds();
  const usedIdSet = new Set(usedIds);

  const tier1Pool = allQuestions.filter((q) => q.tier === 1);
  const tier2Pool = allQuestions.filter((q) => q.tier === 2);
  const tier3Pool = allQuestions.filter((q) => q.tier === 3);

  const t1 = pickTierQuestions(tier1Pool, usedIdSet, QUESTIONS_PER_TIER);
  const t2 = pickTierQuestions(tier2Pool, usedIdSet, QUESTIONS_PER_TIER);
  const t3 = pickTierQuestions(tier3Pool, usedIdSet, QUESTIONS_PER_TIER);

  // If any tier had to wrap around, prune that tier's old IDs so future attempts stay fresh
  let updatedUsedIds = [...usedIds];
  if (t1.resetTierIds) {
    const t1Ids = new Set(tier1Pool.map((q) => q.id));
    updatedUsedIds = updatedUsedIds.filter((id) => !t1Ids.has(id));
  }
  if (t2.resetTierIds) {
    const t2Ids = new Set(tier2Pool.map((q) => q.id));
    updatedUsedIds = updatedUsedIds.filter((id) => !t2Ids.has(id));
  }
  if (t3.resetTierIds) {
    const t3Ids = new Set(tier3Pool.map((q) => q.id));
    updatedUsedIds = updatedUsedIds.filter((id) => !t3Ids.has(id));
  }

  storage.replaceUsedQuestionIds(updatedUsedIds);

  const progressiveList = [...t1.picked, ...t2.picked, ...t3.picked].map(
    shuffleQuestionOptions
  );

  return progressiveList;
}
