import React, { useState, useEffect, useCallback } from 'react';
import {
  initTelegramApp,
  getTelegramUser,
  isAdminUser,
} from './services/telegram.js';
import { storage } from './services/storage.js';
import {
  buildProgressiveQuiz,
  QUIZ_DURATION_SECONDS,
} from './utils/quizBuilder.js';
import { evaluateQuizResults } from './utils/scoring.js';
import WelcomeScreen from './components/WelcomeScreen.jsx';
import QuizScreen from './components/QuizScreen.jsx';
import ResultScreen from './components/ResultScreen.jsx';
import AdminPanel from './components/AdminPanel.jsx';

const SCREENS = {
  WELCOME: 'welcome',
  QUIZ: 'quiz',
  RESULT: 'result',
  ADMIN: 'admin',
};

export default function App() {
  const [screen, setScreen] = useState(SCREENS.WELCOME);
  const [tgUser, setTgUser] = useState(() => getTelegramUser());

  const [courses, setCourses] = useState([]);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [coursesError, setCoursesError] = useState('');

  const [activeSession, setActiveSession] = useState(() =>
    storage.getActiveSession()
  );

  // Active quiz state & async transitions
  const [quizData, setQuizData] = useState(null);
  const [isStartingQuiz, setIsStartingQuiz] = useState(false);
  const [startError, setStartError] = useState('');

  const [isSubmittingQuiz, setIsSubmittingQuiz] = useState(false);
  const [submitError, setSubmitError] = useState('');

  // Latest finished result record
  const [latestResult, setLatestResult] = useState(null);

  const loadCourses = useCallback(async () => {
    setCoursesLoading(true);
    setCoursesError('');
    try {
      const list = await storage.getCourses();
      setCourses(list);
    } catch (err) {
      setCoursesError(
        err?.message || 'Guruhlarni yuklashda xatolik yuz berdi.'
      );
    } finally {
      setCoursesLoading(false);
    }
  }, []);

  useEffect(() => {
    initTelegramApp();
    setTgUser(getTelegramUser());
    loadCourses();
  }, [loadCourses]);

  const adminAccess = isAdminUser(tgUser.id);

  const handleStartTest = useCallback(async (studentInfo) => {
    setIsStartingQuiz(true);
    setStartError('');
    try {
      storage.clearActiveSession();
      const selectedQuestions = await buildProgressiveQuiz();

      const newQuiz = {
        studentInfo,
        questions: selectedQuestions,
        answers: {},
        currentIndex: 0,
        remainingSeconds: QUIZ_DURATION_SECONDS,
      };

      storage.saveActiveSession(newQuiz);
      setActiveSession(newQuiz);
      setQuizData(newQuiz);
      setSubmitError('');
      setScreen(SCREENS.QUIZ);
    } catch (err) {
      setStartError(
        err?.message || 'Testni boshlashda xatolik yuz berdi. Qayta urinib ko‘ring.'
      );
    } finally {
      setIsStartingQuiz(false);
    }
  }, []);

  const handleResumeTest = useCallback(() => {
    const saved = storage.getActiveSession();
    if (!saved || !saved.questions?.length) return;
    setSubmitError('');
    setQuizData({
      studentInfo: saved.studentInfo,
      questions: saved.questions,
      answers: saved.answers || {},
      currentIndex: saved.currentIndex || 0,
      remainingSeconds:
        typeof saved.remainingSeconds === 'number'
          ? saved.remainingSeconds
          : QUIZ_DURATION_SECONDS,
    });
    setScreen(SCREENS.QUIZ);
  }, []);

  const handleFinishQuiz = useCallback(
    async (answersMap, timedOut = false) => {
      if (!quizData) return;

      setIsSubmittingQuiz(true);
      setSubmitError('');

      try {
        const evaluation = evaluateQuizResults(quizData.questions, answersMap);

        const recordPayload = {
          studentName: quizData.studentInfo.fullName,
          username: quizData.studentInfo.username,
          userId: quizData.studentInfo.userId,
          completedAt: new Date().toISOString(),
          timedOut,
          phone: '',
          selectedCourseId: '',
          selectedCourseName: '',
          selectedTeacher: '',
          selectedSchedule: '',
          bookedAt: null,
          ...evaluation,
        };

        const savedRecord = await storage.saveResult(recordPayload);

        // Mark question IDs as used & clear active session only after DB save succeeds
        storage.addUsedQuestionIds(quizData.questions.map((q) => q.id));
        storage.clearActiveSession();
        setActiveSession(null);

        setLatestResult(savedRecord);
        setScreen(SCREENS.RESULT);

        // Refresh courses in background so available seats are up to date
        loadCourses();
      } catch (err) {
        const msg =
          err?.message ||
          'Natijani saqlashda xatolik yuz berdi. Internetni tekshirib qayta urining.';
        setSubmitError(msg);
        throw err;
      } finally {
        setIsSubmittingQuiz(false);
      }
    },
    [quizData, loadCourses]
  );

  const handleBookCourse = useCallback(async (resultId, bookingData) => {
    const updated = await storage.updateResultBooking(resultId, bookingData);
    if (bookingData.selectedCourseId) {
      const updatedCourses = await storage.decrementCourseSeat(
        bookingData.selectedCourseId
      );
      setCourses(updatedCourses);
    }
    if (updated) {
      setLatestResult(updated);
    }
  }, []);

  const handleRetakeTest = useCallback(() => {
    setQuizData(null);
    setLatestResult(null);
    setSubmitError('');
    setStartError('');
    setActiveSession(storage.getActiveSession());
    setScreen(SCREENS.WELCOME);
  }, []);

  if (screen === SCREENS.ADMIN) {
    return (
      <AdminPanel
        onBack={() => setScreen(SCREENS.WELCOME)}
        onDataChanged={loadCourses}
      />
    );
  }

  if (screen === SCREENS.QUIZ && quizData) {
    return (
      <QuizScreen
        studentInfo={quizData.studentInfo}
        questions={quizData.questions}
        initialAnswers={quizData.answers}
        initialIndex={quizData.currentIndex}
        initialRemainingSeconds={quizData.remainingSeconds}
        isSubmitting={isSubmittingQuiz}
        submitError={submitError}
        onFinish={handleFinishQuiz}
      />
    );
  }

  if (screen === SCREENS.RESULT && latestResult) {
    return (
      <ResultScreen
        resultRecord={latestResult}
        courses={courses}
        coursesLoading={coursesLoading}
        coursesError={coursesError}
        onRetryCourses={loadCourses}
        onBookCourse={handleBookCourse}
        onRetakeTest={handleRetakeTest}
      />
    );
  }

  return (
    <WelcomeScreen
      tgUser={tgUser}
      isAdmin={adminAccess}
      activeSession={activeSession}
      isStarting={isStartingQuiz}
      startError={startError}
      onStartTest={handleStartTest}
      onResumeTest={handleResumeTest}
      onOpenAdmin={() => setScreen(SCREENS.ADMIN)}
    />
  );
}
