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
  const [courses, setCourses] = useState(() => storage.getCourses());
  const [activeSession, setActiveSession] = useState(() =>
    storage.getActiveSession()
  );

  // Active quiz state
  const [quizData, setQuizData] = useState(null);

  // Latest finished result record
  const [latestResult, setLatestResult] = useState(null);

  useEffect(() => {
    initTelegramApp();
    setTgUser(getTelegramUser());
  }, []);

  const adminAccess = isAdminUser(tgUser.id);

  const handleStartTest = useCallback((studentInfo) => {
    storage.clearActiveSession();
    const selectedQuestions = buildProgressiveQuiz();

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
    setScreen(SCREENS.QUIZ);
  }, []);

  const handleResumeTest = useCallback(() => {
    const saved = storage.getActiveSession();
    if (!saved || !saved.questions?.length) return;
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
    (answersMap, timedOut = false) => {
      if (!quizData) return;

      const evaluation = evaluateQuizResults(quizData.questions, answersMap);

      // Mark these question IDs as used so next attempt avoids repeating them
      storage.addUsedQuestionIds(quizData.questions.map((q) => q.id));
      storage.clearActiveSession();
      setActiveSession(null);

      const record = {
        id: `res_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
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

      storage.saveResult(record);
      setLatestResult(record);
      setCourses(storage.getCourses());
      setScreen(SCREENS.RESULT);
    },
    [quizData]
  );

  const handleBookCourse = useCallback((resultId, bookingData) => {
    const updated = storage.updateResultBooking(resultId, bookingData);
    if (bookingData.selectedCourseId) {
      const updatedCourses = storage.decrementCourseSeat(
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
    setActiveSession(storage.getActiveSession());
    setScreen(SCREENS.WELCOME);
  }, []);

  if (screen === SCREENS.ADMIN) {
    return (
      <AdminPanel
        onBack={() => setScreen(SCREENS.WELCOME)}
        onDataChanged={() => setCourses(storage.getCourses())}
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
        onFinish={handleFinishQuiz}
      />
    );
  }

  if (screen === SCREENS.RESULT && latestResult) {
    return (
      <ResultScreen
        resultRecord={latestResult}
        courses={courses}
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
      onStartTest={handleStartTest}
      onResumeTest={handleResumeTest}
      onOpenAdmin={() => setScreen(SCREENS.ADMIN)}
    />
  );
}
