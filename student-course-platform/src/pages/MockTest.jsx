import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  FileBadge,
  HelpCircle,
  Loader2,
  Lock,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Trophy,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { API_BASE_URL } from '../config/api';
import { useAuth } from '../context/AuthContext';
import progressService from '../services/progressService';
import CertificateModal from '../components/student/CertificateModal';
import Swal from 'sweetalert2';

const MAX_TAB_SWITCHES = 3;
const TAB_SWITCH_GRACE_MS = 1500; // Ignores ultra-brief glitches/accidental notification pulls < 1.5s

const shuffleQuestions = (list) => {
  const arr = [...(list || [])];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

function MockTest() {
  const { courseId, subjectIndex, chapterIndex } = useParams();
  const navigate = useNavigate();
  const { user, updateUserProfile } = useAuth();

  const [chapter, setChapter] = useState(null);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState({});
  const [showResults, setShowResults] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [testStarted, setTestStarted] = useState(false);
  const [testStartTime, setTestStartTime] = useState(null);
  const [gradedResult, setGradedResult] = useState(null);
  const [reviewMap, setReviewMap] = useState({});
  const [ranking, setRanking] = useState(null);
  const [improvement, setImprovement] = useState(null);
  const [certificateModal, setCertificateModal] = useState({
    isOpen: false,
    data: null,
    loading: false,
  });
  const [profilePrompt, setProfilePrompt] = useState({
    isOpen: false,
    name: '',
    studentClass: '',
    saving: false,
    error: '',
  });
  // Anti-cheat state
  const [shuffledQuestions, setShuffledQuestions] = useState([]);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [copyAttemptCount, setCopyAttemptCount] = useState(0);
  const [integrityToast, setIntegrityToast] = useState('');

  const answersRef = useRef({});
  const submittingRef = useRef(false);
  const endTimeRef = useRef(null);
  const hiddenAtRef = useRef(null);
  const tabSwitchCountRef = useRef(0);
  const copyAttemptCountRef = useRef(0);
  const violationLogRef = useRef([]);
  const shuffledQuestionsRef = useRef([]);
  const autoReasonRef = useRef('');
  const toastTimerRef = useRef(null);

  const showIntegrityToast = (msg) => {
    setIntegrityToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setIntegrityToast(''), 3000);
  };

  const recordViolation = (type, awaySeconds = 0) => {
    if (violationLogRef.current.length < 20) {
      violationLogRef.current.push({
        type,
        at: new Date().toISOString(),
        awaySeconds,
      });
    }
  };

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    shuffledQuestionsRef.current = shuffledQuestions;
  }, [shuffledQuestions]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    fetchChapter();
  }, [courseId, subjectIndex, chapterIndex]);

  // Anti-cheat listeners active ONLY while student is taking the test
  useEffect(() => {
    if (!testStarted || showResults) return;

    const handleVisibilityChange = () => {
      if (submittingRef.current) return;
      if (document.hidden) {
        if (!hiddenAtRef.current) {
          hiddenAtRef.current = Date.now();
        }
        return;
      }

      // Returned to the exam tab/app
      if (hiddenAtRef.current) {
        const awayMs = Date.now() - hiddenAtRef.current;
        hiddenAtRef.current = null;

        // Safe grace window for accidental notification shade / tiny OS popups
        if (awayMs < TAB_SWITCH_GRACE_MS) return;

        const awaySeconds = Math.max(1, Math.round(awayMs / 1000));
        const nextCount = tabSwitchCountRef.current + 1;
        tabSwitchCountRef.current = nextCount;
        setTabSwitchCount(nextCount);
        recordViolation('tab_switch', awaySeconds);

        if (nextCount >= MAX_TAB_SWITCHES) {
          autoReasonRef.current = 'tab_switch_limit';
          Swal.fire({
            title: 'Test Auto-Submitted',
            text: `You left the exam screen ${MAX_TAB_SWITCHES} times (away ${awaySeconds}s). Your test has been submitted automatically and flagged for review.`,
            icon: 'error',
            allowOutsideClick: false,
            confirmButtonText: 'View Results',
            confirmButtonColor: '#ef4444',
          });
          handleSubmitTest('tab_switch_limit');
        } else if (nextCount === MAX_TAB_SWITCHES - 1) {
          Swal.fire({
            title: `Final Warning (${nextCount}/${MAX_TAB_SWITCHES})`,
            text: `You were away from the exam for ${awaySeconds}s. One more tab or app switch will auto-submit your test immediately.`,
            icon: 'warning',
            confirmButtonText: 'Return to Exam',
            confirmButtonColor: '#d97706',
          });
        } else {
          Swal.fire({
            title: `Warning (${nextCount}/${MAX_TAB_SWITCHES})`,
            text: `Switching tabs or apps is not allowed during the mock test (away ${awaySeconds}s). This activity is logged for your teacher.`,
            icon: 'warning',
            confirmButtonText: 'Continue Exam',
            confirmButtonColor: '#4f46e5',
          });
        }
      }
    };

    const handleFullscreenChange = () => {
      if (!document.fullscreenElement && !submittingRef.current) {
        recordViolation('fullscreen_exit', 0);
        showIntegrityToast('Fullscreen exited — this event has been logged.');
      }
    };

    const handleKeyDown = (e) => {
      const key = (e.key || '').toLowerCase();
      if (
        ((e.ctrlKey || e.metaKey) && ['c', 'v', 'x', 'a', 'p', 'u'].includes(key)) ||
        e.key === 'PrintScreen'
      ) {
        e.preventDefault();
        const nextCopy = copyAttemptCountRef.current + 1;
        copyAttemptCountRef.current = nextCopy;
        setCopyAttemptCount(nextCopy);
        recordViolation('copy_attempt', 0);
        showIntegrityToast('Copying & shortcuts are disabled during the mock test.');
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [testStarted, showResults]);

  const handleBlockedCopyAction = (e) => {
    if (!testStarted || showResults) return;
    e.preventDefault();
    const nextCopy = copyAttemptCountRef.current + 1;
    copyAttemptCountRef.current = nextCopy;
    setCopyAttemptCount(nextCopy);
    recordViolation('copy_attempt', 0);
    showIntegrityToast('Copy, paste & long-press are disabled during the exam.');
  };

  // Whole-test wall-clock countdown (accurate even if student switches tabs or locks phone)
  useEffect(() => {
    if (!testStarted || showResults || !endTimeRef.current) return;
    const syncRemaining = () => {
      const remaining = Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000));
      setTimeLeft(remaining);
      return remaining;
    };
    syncRemaining();
    const timer = setInterval(() => {
      if (syncRemaining() <= 0) {
        clearInterval(timer);
      }
    }, 500);
    return () => clearInterval(timer);
  }, [testStarted, showResults]);

  // Auto-submit when whole-test timer hits zero
  useEffect(() => {
    if (testStarted && !showResults && timeLeft === 0 && endTimeRef.current && (shuffledQuestionsRef.current.length || chapter?.questions?.length || 0) > 0) {
      handleSubmitTest('time_up');
    }
  }, [timeLeft, testStarted, showResults]);

  const getTestDurationSeconds = (ch) => {
    const minutes = Number(ch?.testDuration) > 0 ? Math.round(Number(ch.testDuration)) : 30;
    return minutes * 60;
  };

  const fetchChapter = async () => {
    try {
      const token = localStorage.getItem('token');

      if (subjectIndex !== undefined) {
        const response = await fetch(`${API_BASE_URL}/api/protected/student/course/${courseId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.ok) {
          const data = await response.json();
          const course = data.data.course;
          const found =
            course.subjects?.[parseInt(subjectIndex, 10)]?.chapters?.[parseInt(chapterIndex, 10)];
          if (found) {
            setChapter({
              ...found,
              courseTitle: course.title,
              subjectTitle: course.subjects[parseInt(subjectIndex, 10)].title,
            });
            setTimeLeft(getTestDurationSeconds(found));
            if (found._id) {
              progressService
                .getChapterRanking(courseId, found._id)
                .then((res) => setRanking(res?.data?.ranking || null))
                .catch(() => {});
            }
          }
        }
      } else {
        const response = await fetch(
          `${API_BASE_URL}/api/protected/student/course/${courseId}/chapter/${chapterIndex}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (response.ok) {
          const data = await response.json();
          const found = data.data.chapter;
          setChapter(found);
          setTimeLeft(getTestDurationSeconds(found));
          if (found?._id) {
            progressService
              .getChapterRanking(courseId, found._id)
              .then((res) => setRanking(res?.data?.ranking || null))
              .catch(() => {});
          }
        }
      }
    } catch (error) {
      console.error('Error fetching chapter:', error);
    } finally {
      setLoading(false);
    }
  };

  const maxAttempts = Math.max(
    0,
    Math.floor(Number(chapter?.maxAttempts ?? ranking?.maxAttempts ?? 0) || 0)
  );
  const attemptsUsed = Number(ranking?.attemptsCount) || 0;
  const attemptsRemaining = maxAttempts > 0 ? Math.max(0, maxAttempts - attemptsUsed) : null;
  const hasReachedMaxAttempts = maxAttempts > 0 && attemptsUsed >= maxAttempts;

  const beginTestNow = () => {
    if (!chapter?.questions?.length || hasReachedMaxAttempts) return;
    // Freshly shuffle questions for every attempt & reset anti-cheat counters
    const randomized = shuffleQuestions(chapter.questions);
    setShuffledQuestions(randomized);
    shuffledQuestionsRef.current = randomized;
    setAnswers({});
    answersRef.current = {};
    setCurrentQuestion(0);
    setTabSwitchCount(0);
    setCopyAttemptCount(0);
    tabSwitchCountRef.current = 0;
    copyAttemptCountRef.current = 0;
    violationLogRef.current = [];
    hiddenAtRef.current = null;
    autoReasonRef.current = '';

    const durationSecs = getTestDurationSeconds(chapter);
    endTimeRef.current = Date.now() + durationSecs * 1000;
    setTimeLeft(durationSecs);
    setTestStartTime(Date.now());
    setTestStarted(true);

    // Best-effort fullscreen (silently skipped on browsers like iOS Safari)
    if (document.documentElement?.requestFullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  };

  // Show Name & Class confirmation popup (with Skip option) before starting timer
  const startTest = () => {
    if (!chapter?.questions?.length) return;
    if (hasReachedMaxAttempts) {
      Swal.fire({
        title: 'Attempt Limit Reached',
        text: `You have used all ${maxAttempts} allowed ${maxAttempts === 1 ? 'attempt' : 'attempts'} for this mock test.`,
        icon: 'info',
        confirmButtonColor: '#4f46e5',
      });
      return;
    }
    const initialName = user?.profile?.name || user?.name || user?.googleProfile?.name || '';
    const initialClass = user?.profile?.studentClass || user?.studentClass || '';
    setProfilePrompt({
      isOpen: true,
      name: initialName,
      studentClass: initialClass,
      saving: false,
      error: '',
    });

    // Silently sync latest saved profile from server in case it was updated elsewhere
    progressService
      .getProfile()
      .then((res) => {
        const p = res?.data?.profile;
        if (p) {
          setProfilePrompt((prev) =>
            prev.isOpen
              ? {
                  ...prev,
                  name: prev.name || p.name || '',
                  studentClass: prev.studentClass || p.studentClass || '',
                }
              : prev
          );
        }
      })
      .catch(() => {});
  };

  const handleSaveProfileAndStart = async (e) => {
    e.preventDefault();
    const trimmedName = profilePrompt.name.trim();
    const trimmedClass = profilePrompt.studentClass.trim();
    if (!trimmedName) {
      setProfilePrompt((prev) => ({ ...prev, error: 'Please enter your name or click Skip.' }));
      return;
    }
    setProfilePrompt((prev) => ({ ...prev, saving: true, error: '' }));
    try {
      await progressService.updateProfile({ name: trimmedName, studentClass: trimmedClass });
      updateUserProfile({ name: trimmedName, studentClass: trimmedClass });
      setProfilePrompt((prev) => ({ ...prev, isOpen: false, saving: false }));
      beginTestNow();
    } catch (err) {
      setProfilePrompt((prev) => ({
        ...prev,
        saving: false,
        error: err.message || 'Could not update profile. You can also skip and start now.',
      }));
    }
  };

  const handleSkipProfileAndStart = () => {
    setProfilePrompt((prev) => ({ ...prev, isOpen: false, error: '' }));
    beginTestNow();
  };

  const handleAnswerSelect = (questionIndex, optionIndex) => {
    setAnswers((prev) => ({
      ...prev,
      [questionIndex]: optionIndex,
    }));
  };

  const handleSubmitTest = async (forcedReason = '') => {
    const activeQs =
      shuffledQuestionsRef.current.length > 0
        ? shuffledQuestionsRef.current
        : chapter?.questions || [];
    if (submittingRef.current || activeQs.length === 0) return;
    submittingRef.current = true;
    setSubmitting(true);

    const effectiveAutoReason =
      typeof forcedReason === 'string' && forcedReason ? forcedReason : autoReasonRef.current || '';

    const latestAnswers = answersRef.current;
    const totalQuestions = activeQs.length;
    const timeSpentSeconds = testStartTime ? Math.round((Date.now() - testStartTime) / 1000) : 0;

    // Submit answers matched strictly by questionId (works seamlessly with shuffled questions!)
    const submissionAnswers = activeQs.map((question, index) => ({
      questionId: question._id || index.toString(),
      selectedOptionIndex: latestAnswers[index] !== undefined ? latestAnswers[index] : -1,
    }));

    try {
      const response = await progressService.saveTestResult({
        courseId,
        chapterId: chapter._id,
        timeSpent: timeSpentSeconds,
        answers: submissionAnswers,
        tabSwitchCount: tabSwitchCountRef.current,
        copyAttemptCount: copyAttemptCountRef.current,
        autoSubmittedReason: effectiveAutoReason,
        violationLog: violationLogRef.current,
      });

      const serverResult = response?.data?.testResult;
      const serverReview = response?.data?.review || [];
      const nextMap = {};
      serverReview.forEach((item) => {
        nextMap[item.questionId] = item;
      });
      setReviewMap(nextMap);

      const finalCorrect = serverResult?.correctAnswers ?? 0;
      const finalTotal = serverResult?.totalQuestions ?? totalQuestions;
      const finalScore =
        serverResult?.score ?? (finalTotal > 0 ? Math.round((finalCorrect / finalTotal) * 100) : 0);

      setGradedResult({
        score: finalCorrect,
        total: finalTotal,
        percentage: finalScore,
        attemptNumber: serverResult?.attemptNumber || (ranking?.attemptsCount || 0) + 1,
      });

      const serverRanking = response?.data?.ranking || null;
      const serverImprovement = response?.data?.improvement || null;
      setRanking(serverRanking);
      setImprovement(serverImprovement);
      // Invalidate cached certificate so next view reflects this new attempt
      setCertificateModal({ isOpen: false, data: null, loading: false });

      // Update chapter progress in background so results modal displays immediately
      progressService
        .updateChapterProgress(courseId, chapter._id, timeSpentSeconds / 60)
        .catch(() => {});

      const passed = finalScore >= 60;
      const rankLine = serverRanking?.rank
        ? ` | Class Rank: #${serverRanking.rank} of ${serverRanking.totalParticipants}`
        : '';
      if (effectiveAutoReason !== 'tab_switch_limit') {
        Swal.fire({
          title: serverImprovement?.rankImproved
            ? 'Rank Improved!'
            : effectiveAutoReason === 'time_up'
            ? 'Time Up — Test Submitted'
            : passed
            ? 'Great job!'
            : 'Test Submitted',
          text: `Attempt #${serverResult?.attemptNumber || 1}: ${finalCorrect}/${finalTotal} (${finalScore}%)${rankLine}`,
          icon: passed || serverImprovement?.rankImproved ? 'success' : 'info',
          confirmButtonText: 'View Rank & Review',
          confirmButtonColor: passed ? '#10b981' : '#4f46e5',
        });
      }

      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }

      setShowResults(true);
      setTestStarted(false);
    } catch (error) {
      console.error('Failed to save test result:', error);
      if (error.code === 'MAX_ATTEMPTS_REACHED') {
        setTestStarted(false);
        endTimeRef.current = null;
        if (chapter?._id) {
          progressService
            .getChapterRanking(courseId, chapter._id)
            .then((res) => setRanking(res?.data?.ranking || null))
            .catch(() => {});
        }
        Swal.fire({
          title: 'Attempt Limit Reached',
          text: error.message || 'You have reached the maximum number of attempts for this mock test.',
          icon: 'warning',
          confirmButtonText: 'OK',
          confirmButtonColor: '#4f46e5',
        });
      } else {
        Swal.fire({
          title: 'Submission Failed',
          text: error.message || 'Could not submit your test. Please check your connection and try again.',
          icon: 'error',
          confirmButtonText: 'OK',
          confirmButtonColor: '#ef4444',
        });
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleOpenCertificate = async () => {
    if (!chapter?._id) return;
    if (certificateModal.data) {
      setCertificateModal((prev) => ({ ...prev, isOpen: true }));
      return;
    }
    setCertificateModal((prev) => ({ ...prev, loading: true }));
    try {
      const res = await progressService.getCertificateData(courseId, chapter._id);
      setCertificateModal({
        isOpen: true,
        data: res?.data?.certificate || null,
        loading: false,
      });
    } catch (err) {
      setCertificateModal({ isOpen: false, data: null, loading: false });
      Swal.fire({
        title: 'Certificate Unavailable',
        text: err.message || 'Complete at least one attempt to generate your certificate.',
        icon: 'warning',
        confirmButtonColor: '#4f46e5',
      });
    }
  };

  const resetTest = () => {
    setAnswers({});
    answersRef.current = {};
    setShuffledQuestions([]);
    shuffledQuestionsRef.current = [];
    setTabSwitchCount(0);
    setCopyAttemptCount(0);
    tabSwitchCountRef.current = 0;
    copyAttemptCountRef.current = 0;
    violationLogRef.current = [];
    hiddenAtRef.current = null;
    autoReasonRef.current = '';
    setGradedResult(null);
    setReviewMap({});
    setImprovement(null);
    setCurrentQuestion(0);
    setShowResults(false);
    setTestStarted(false);
    endTimeRef.current = null;
    setTimeLeft(getTestDurationSeconds(chapter));
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-56px)] lg:min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
        <p className="text-sm font-medium text-slate-500">Preparing your test...</p>
      </div>
    );
  }

  const questions =
    shuffledQuestions.length > 0 ? shuffledQuestions : chapter?.questions || [];
  const totalQuestions = questions.length;
  const answeredCount = Object.keys(answers).length;

  if (!chapter || totalQuestions === 0) {
    return (
      <div className="min-h-[calc(100vh-56px)] lg:min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 max-w-md w-full text-center">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-4">
            <HelpCircle className="w-7 h-7" />
          </div>
          <h2 className="font-display text-xl font-bold text-slate-900 mb-2">
            No questions available
          </h2>
          <p className="text-sm text-slate-500 mb-6">
            This chapter doesn&apos;t have any mock test questions yet.
          </p>
          <button
            type="button"
            onClick={() => navigate(`/student/course/${courseId}`)}
            className="w-full min-h-[46px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition"
          >
            Back to Course
          </button>
        </div>
      </div>
    );
  }

  /* ==================== START SCREEN ==================== */
  if (!testStarted && !showResults) {
    return (
      <div className="min-h-[calc(100vh-56px)] lg:min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 max-w-md w-full"
        >
          <div className="text-center mb-6">
            <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-4">
              <HelpCircle className="w-7 h-7" />
            </div>
            {chapter.subjectTitle && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-semibold mb-2">
                {chapter.subjectTitle}
              </span>
            )}
            <h1 className="font-display text-2xl font-extrabold text-slate-900">
              {chapter.title}
            </h1>
            <p className="text-sm text-slate-500 mt-1">{chapter.courseTitle || 'Chapter Mock Test'}</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-6">
            <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 text-center">
              <p className="font-display text-lg font-extrabold text-slate-900 tabular-nums">
                {totalQuestions}
              </p>
              <p className="text-[11px] font-medium text-slate-500">Questions</p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 text-center">
              <p className="font-display text-lg font-extrabold text-slate-900 tabular-nums">
                {formatTime(timeLeft)}
              </p>
              <p className="text-[11px] font-medium text-slate-500">Time Limit</p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 text-center">
              <p className="font-display text-lg font-extrabold text-slate-900 tabular-nums">60%</p>
              <p className="text-[11px] font-medium text-slate-500">Pass Mark</p>
            </div>
            <div className={`rounded-xl border p-3 text-center ${
              hasReachedMaxAttempts
                ? 'bg-red-50 border-red-200'
                : maxAttempts > 0
                ? 'bg-amber-50 border-amber-200'
                : 'bg-slate-50 border-slate-200/70'
            }`}>
              <p className={`font-display text-lg font-extrabold tabular-nums ${
                hasReachedMaxAttempts
                  ? 'text-red-700'
                  : maxAttempts > 0
                  ? 'text-amber-700'
                  : 'text-slate-900'
              }`}>
                {maxAttempts > 0 ? `${attemptsUsed}/${maxAttempts}` : '∞'}
              </p>
              <p className="text-[11px] font-medium text-slate-500">
                {maxAttempts > 0 ? 'Attempts' : 'Unlimited'}
              </p>
            </div>
          </div>

          {ranking && ranking.attemptsCount > 0 && (
            <div className="mb-5 rounded-xl bg-indigo-50/80 border border-indigo-100 p-3.5">
              <div className="flex items-center justify-between text-xs font-semibold text-indigo-800 mb-2">
                <span className="inline-flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5 text-amber-500" />
                  Your Current Standing
                </span>
                <span>{ranking.attemptsCount} {ranking.attemptsCount === 1 ? 'attempt' : 'attempts'}</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-white rounded-lg p-2.5 text-center border border-indigo-100">
                  <p className="font-display text-lg font-extrabold text-indigo-700 tabular-nums">
                    {ranking.rank ? `#${ranking.rank}` : '—'}
                    <span className="text-xs font-medium text-slate-400">
                      {' '}of {ranking.totalParticipants}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500">Class Rank</p>
                </div>
                <div className="bg-white rounded-lg p-2.5 text-center border border-indigo-100">
                  <p className="font-display text-lg font-extrabold text-emerald-600 tabular-nums">
                    {ranking.bestScore ?? 0}%
                  </p>
                  <p className="text-[11px] text-slate-500">Best Score</p>
                </div>
              </div>
            </div>
          )}

          {/* Anti-Cheat Exam Rules Notice */}
          <div className="mb-5 rounded-xl bg-amber-50/90 border border-amber-200 px-3.5 py-3 text-left flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="text-[11px] sm:text-xs text-amber-900 leading-relaxed">
              <p className="font-bold">Fair Exam Rules</p>
              <p className="mt-0.5 text-amber-800">
                Questions are shuffled. Copy/paste is disabled. Switching tabs or apps{' '}
                <strong>{MAX_TAB_SWITCHES} times</strong> will auto-submit your test (brief accidental notifications under 1.5s are ignored). Activity is visible to your admin.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {hasReachedMaxAttempts ? (
              <div className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 text-center">
                <Lock className="w-4 h-4 flex-shrink-0" />
                <span>
                  Maximum attempts reached ({attemptsUsed}/{maxAttempts})
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={startTest}
                className="w-full min-h-[48px] rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white text-sm font-bold shadow-sm transition"
              >
                {attemptsUsed > 0
                  ? attemptsRemaining !== null
                    ? `Retake Test (${attemptsRemaining} left)`
                    : 'Retake to Improve Rank'
                  : 'Start Mock Test'}
              </button>
            )}
            {ranking?.attemptsCount > 0 && (
              <button
                type="button"
                onClick={handleOpenCertificate}
                disabled={certificateModal.loading}
                className="w-full min-h-[44px] rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-sm font-semibold inline-flex items-center justify-center gap-2 transition disabled:opacity-60"
              >
                <FileBadge className="w-4 h-4" />
                {certificateModal.loading ? 'Preparing...' : 'View Certificate (linnetclasses)'}
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate(`/student/course/${courseId}`)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-sm font-semibold transition"
            >
              Back to Course
            </button>
          </div>
        </motion.div>

        {/* Pre-test Name & Class Confirmation Popup (with Skip option) */}
        {profilePrompt.isOpen && (
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-5 sm:p-6"
            >
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center flex-shrink-0">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-extrabold text-slate-900 leading-tight">
                      Update Name &amp; Class
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      This will appear on your <span className="font-semibold text-slate-700">Linnet Classes</span> certificate.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setProfilePrompt((prev) => ({ ...prev, isOpen: false }))}
                  aria-label="Close popup"
                  className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center flex-shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveProfileAndStart} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Name (for Certificate)
                  </label>
                  <input
                    type="text"
                    value={profilePrompt.name}
                    onChange={(e) =>
                      setProfilePrompt((prev) => ({ ...prev, name: e.target.value, error: '' }))
                    }
                    placeholder="Enter your full name"
                    maxLength={80}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Class / Grade
                  </label>
                  <input
                    type="text"
                    value={profilePrompt.studentClass}
                    onChange={(e) =>
                      setProfilePrompt((prev) => ({ ...prev, studentClass: e.target.value }))
                    }
                    placeholder="e.g., Class 10, Class 12, B.Ed."
                    maxLength={40}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {profilePrompt.error && (
                  <p className="text-xs font-medium text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                    {profilePrompt.error}
                  </p>
                )}

                <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    onClick={handleSkipProfileAndStart}
                    disabled={profilePrompt.saving}
                    className="flex-1 min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold transition disabled:opacity-60"
                  >
                    Skip &amp; Start Test
                  </button>
                  <button
                    type="submit"
                    disabled={profilePrompt.saving}
                    className="flex-1 min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-sm transition disabled:opacity-60"
                  >
                    {profilePrompt.saving ? 'Saving...' : 'Save & Start Test'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        <CertificateModal
          isOpen={certificateModal.isOpen}
          onClose={() => setCertificateModal((prev) => ({ ...prev, isOpen: false }))}
          certificate={certificateModal.data}
        />
      </div>
    );
  }

  /* ==================== RESULTS SCREEN ==================== */
  if (showResults) {
    const results = gradedResult || { score: 0, total: totalQuestions, percentage: 0 };
    const passed = results.percentage >= 60;

    return (
      <div className="min-h-[calc(100vh-56px)] lg:min-h-screen bg-slate-50 p-3 sm:p-6">
        <div className="max-w-3xl mx-auto space-y-5">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-8 text-center"
          >
            <div
              className={`w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 ${
                passed ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'
              }`}
            >
              <Award className="w-8 h-8" />
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
              {passed ? 'Well done!' : 'Keep practicing!'}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {chapter.title}
              {results.attemptNumber ? ` • Attempt #${results.attemptNumber}` : ''}
            </p>

            {/* Improvement Callout */}
            {(improvement?.rankImproved || improvement?.scoreImproved) && (
              <div className="mt-4 inline-flex flex-wrap items-center justify-center gap-2 px-3.5 py-2 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
                <TrendingUp className="w-4 h-4" />
                {improvement.rankImproved && (
                  <span>
                    Rank improved: #{improvement.previousRank} &rarr; #{ranking?.rank}
                  </span>
                )}
                {improvement.rankImproved && improvement.scoreImproved && <span>&middot;</span>}
                {improvement.scoreImproved && (
                  <span>
                    New best: {improvement.previousBestScore}% &rarr; {results.percentage}%
                  </span>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 mt-6">
              <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-3 sm:p-4">
                <p className="font-display text-xl sm:text-2xl font-extrabold text-emerald-700 tabular-nums">
                  {results.score}/{results.total}
                </p>
                <p className="text-[11px] sm:text-xs font-medium text-emerald-700/80">Correct</p>
              </div>
              <div className="rounded-xl bg-indigo-50 border border-indigo-100 p-3 sm:p-4">
                <p className="font-display text-xl sm:text-2xl font-extrabold text-indigo-700 tabular-nums">
                  {results.percentage}%
                </p>
                <p className="text-[11px] sm:text-xs font-medium text-indigo-700/80">This Attempt</p>
              </div>
              <div className="rounded-xl bg-amber-50 border border-amber-100 p-3 sm:p-4">
                <p className="font-display text-xl sm:text-2xl font-extrabold text-amber-700 tabular-nums">
                  {ranking?.rank ? `#${ranking.rank}` : '—'}
                </p>
                <p className="text-[11px] sm:text-xs font-medium text-amber-700/80">
                  Rank of {ranking?.totalParticipants || 1}
                </p>
              </div>
              <div className="rounded-xl bg-violet-50 border border-violet-100 p-3 sm:p-4">
                <p className="font-display text-xl sm:text-2xl font-extrabold text-violet-700 tabular-nums">
                  {ranking?.bestScore ?? results.percentage}%
                </p>
                <p className="text-[11px] sm:text-xs font-medium text-violet-700/80">
                  Best Score
                </p>
              </div>
            </div>

            {(tabSwitchCount > 0 || copyAttemptCount > 0 || autoReasonRef.current === 'tab_switch_limit') && (
              <div
                className={`mt-4 rounded-xl px-4 py-3 text-left text-xs sm:text-sm flex items-start gap-2.5 border ${
                  autoReasonRef.current === 'tab_switch_limit'
                    ? 'bg-red-50 border-red-200 text-red-800'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                <ShieldAlert className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    {autoReasonRef.current === 'tab_switch_limit'
                      ? 'Auto-submitted due to tab/app switch limit'
                      : 'Exam activity recorded'}
                  </p>
                  <p className="text-xs opacity-90 mt-0.5">
                    Tab/app switches: <strong>{tabSwitchCount}/{MAX_TAB_SWITCHES}</strong>
                    {copyAttemptCount > 0 && (
                      <>
                        {' '}&middot; Blocked copy attempts: <strong>{copyAttemptCount}</strong>
                      </>
                    )}
                    . This report is visible to your admin.
                  </p>
                </div>
              </div>
            )}

            {/* Certificate Banner */}
            <div className="mt-5 rounded-xl bg-gradient-to-r from-indigo-950 to-indigo-800 p-4 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-amber-400/20 text-amber-300 flex items-center justify-center flex-shrink-0">
                  <FileBadge className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">
                    {passed ? 'Certificate of Achievement' : 'Certificate of Participation'}
                  </p>
                  <p className="text-xs text-indigo-200 truncate">
                    Issued by <strong>linnetclasses</strong> &middot; Based on your best score &amp; rank
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleOpenCertificate}
                disabled={certificateModal.loading}
                className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-indigo-950 text-xs sm:text-sm font-bold whitespace-nowrap transition disabled:opacity-60"
              >
                {certificateModal.loading ? 'Generating...' : 'Generate Certificate'}
              </button>
            </div>

            <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
              {hasReachedMaxAttempts ? (
                <div className="flex-1 min-h-[46px] px-5 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 text-sm font-semibold inline-flex items-center justify-center gap-2">
                  <Lock className="w-4 h-4" />
                  Limit Reached ({attemptsUsed}/{maxAttempts})
                </div>
              ) : (
                <button
                  type="button"
                  onClick={resetTest}
                  className="flex-1 min-h-[46px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition"
                >
                  <RotateCcw className="w-4 h-4" />
                  {attemptsRemaining !== null
                    ? `Try Again (${attemptsRemaining} left)`
                    : 'Try Again to Improve Rank'}
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate(`/student/course/${courseId}`)}
                className="flex-1 min-h-[46px] px-5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold inline-flex items-center justify-center gap-2 transition"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Course
              </button>
            </div>
          </motion.div>

          {/* Enrolled Students Leaderboard */}
          {ranking && ranking.leaderboard && ranking.leaderboard.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-amber-500" />
                  <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
                    Class Leaderboard
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                  <Users className="w-3.5 h-3.5" />
                  {ranking.totalParticipants} of {ranking.totalEnrolled} enrolled attempted
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {ranking.leaderboard.map((entry) => {
                  const medalTone =
                    entry.rank === 1
                      ? 'bg-amber-100 text-amber-700'
                      : entry.rank === 2
                      ? 'bg-slate-200 text-slate-700'
                      : entry.rank === 3
                      ? 'bg-orange-100 text-orange-700'
                      : 'bg-slate-100 text-slate-600';
                  return (
                    <div
                      key={`${entry.rank}-${entry.name}-${entry.isCurrentUser}`}
                      className={`py-2.5 px-2.5 sm:px-3 rounded-xl flex items-center justify-between gap-3 ${
                        entry.isCurrentUser ? 'bg-indigo-50 ring-1 ring-indigo-200 my-1' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-lg text-xs font-extrabold flex items-center justify-center flex-shrink-0 tabular-nums ${medalTone}`}
                        >
                          #{entry.rank}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {entry.name}
                            {entry.isCurrentUser && (
                              <span className="ml-1.5 text-[11px] font-bold text-indigo-600">
                                (You)
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-slate-500 tabular-nums">
                            {entry.studentClass ? `${entry.studentClass} · ` : ''}
                            {entry.attempts} {entry.attempts === 1 ? 'attempt' : 'attempts'} &middot;{' '}
                            {formatTime(entry.timeSpent)}
                          </p>
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-sm sm:text-base font-extrabold text-slate-900 tabular-nums">
                          {entry.bestScore}%
                        </p>
                        <p className="text-[10px] text-slate-400 tabular-nums">
                          {entry.correctAnswers}/{entry.totalQuestions}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Attempt History */}
          {ranking && ranking.attemptHistory && ranking.attemptHistory.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
                  Your Attempt History
                </h2>
                <span className="text-xs font-medium text-slate-500">
                  {ranking.attemptsCount} total
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {ranking.attemptHistory.map((item) => (
                  <div
                    key={item._id || item.attemptNumber}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-bold text-slate-700 whitespace-nowrap">
                        Attempt #{item.attemptNumber}
                      </span>
                      {item.isBest && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold uppercase">
                          Best
                        </span>
                      )}
                      <span className="text-slate-400 hidden sm:inline truncate">
                        {new Date(item.completedAt).toLocaleString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0 tabular-nums">
                      <span className="text-slate-500">{formatTime(item.timeSpent)}</span>
                      <span className="font-bold text-slate-900">
                        {item.score}% ({item.correctAnswers}/{item.totalQuestions})
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Answer Review */}
          <div className="space-y-3">
            <h2 className="font-display text-lg font-bold text-slate-900 px-1">
              Answer Review
            </h2>
            {questions.map((question, index) => {
              const qId = question._id || index.toString();
              const review = reviewMap[qId];
              const userAns = answers[index];
              const correctIdx =
                review?.correctAnswer !== undefined ? review.correctAnswer : question.correctAnswer;
              const isCorrect =
                review?.isCorrect !== undefined
                  ? Boolean(review.isCorrect)
                  : correctIdx !== undefined && userAns === correctIdx;
              const explanation = review?.explanation ?? question.explanation;

              return (
                <div
                  key={qId}
                  className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${
                        isCorrect ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'
                      }`}
                    >
                      {isCorrect ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <XCircle className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm sm:text-base font-semibold text-slate-900 leading-snug break-words">
                        Q{index + 1}. {question.question}
                      </p>

                      {question.questionImage && (
                        <img
                          src={question.questionImage}
                          alt="Question illustration"
                          className="mt-3 max-h-48 w-auto rounded-lg border border-slate-200"
                        />
                      )}

                      <div className="mt-3 space-y-1.5 text-xs sm:text-sm">
                        {correctIdx !== undefined && (
                          <p className="text-emerald-700 font-medium">
                            Correct answer: {question.options[correctIdx]}
                          </p>
                        )}
                        {userAns !== undefined && userAns !== correctIdx && (
                          <p className="text-red-600">
                            Your answer: {question.options[userAns]}
                          </p>
                        )}
                        {userAns === undefined && (
                          <p className="text-slate-500">Not answered</p>
                        )}
                        {explanation && (
                          <div className="mt-2 p-3 rounded-xl bg-indigo-50 border border-indigo-100 text-slate-700 leading-relaxed">
                            <span className="font-semibold text-indigo-800">Explanation: </span>
                            {explanation}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <CertificateModal
          isOpen={certificateModal.isOpen}
          onClose={() => setCertificateModal((prev) => ({ ...prev, isOpen: false }))}
          certificate={certificateModal.data}
        />
      </div>
    );
  }

  /* ==================== ACTIVE TEST SCREEN ==================== */
  const currentQ = questions[currentQuestion];
  const isLowTime = timeLeft <= 60;
  const progressPct = Math.round(((currentQuestion + 1) / totalQuestions) * 100);

  return (
    <div
      className="min-h-[calc(100vh-56px)] lg:min-h-screen bg-slate-50 text-slate-900 pb-6 select-none"
      onCopy={handleBlockedCopyAction}
      onCut={handleBlockedCopyAction}
      onPaste={handleBlockedCopyAction}
      onContextMenu={handleBlockedCopyAction}
      style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none' }}
    >
      {/* Floating integrity warning toast */}
      {integrityToast && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 max-w-sm w-[92vw] px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-xl flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0" />
          <span>{integrityToast}</span>
        </div>
      )}

      {/* Sticky Test Header */}
      <header className="sticky top-14 lg:top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-3 sm:px-5 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => navigate(`/student/course/${courseId}`)}
              aria-label="Exit test"
              className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 flex-shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="font-display text-sm sm:text-base font-bold text-slate-900 truncate">
                {chapter.title}
              </p>
              <p className="text-[11px] sm:text-xs text-slate-500">
                Q{currentQuestion + 1}/{totalQuestions} &middot; {answeredCount} answered
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            <div
              title="Tab/App switches detected"
              className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-full text-[11px] sm:text-xs font-bold tabular-nums border ${
                tabSwitchCount >= MAX_TAB_SWITCHES
                  ? 'bg-red-50 border-red-200 text-red-700'
                  : tabSwitchCount > 0
                  ? 'bg-amber-50 border-amber-200 text-amber-700'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
              }`}
            >
              {tabSwitchCount > 0 ? (
                <ShieldAlert className="w-3.5 h-3.5" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5" />
              )}
              <span>
                {tabSwitchCount}/{MAX_TAB_SWITCHES}
              </span>
            </div>

            <div
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-xs sm:text-sm font-bold tabular-nums border ${
                isLowTime
                  ? 'bg-red-50 border-red-200 text-red-600'
                  : 'bg-slate-100 border-slate-200 text-slate-800'
              }`}
            >
              <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              {formatTime(timeLeft)}
            </div>
          </div>
        </div>
        <div className="h-1 bg-slate-100">
          <div
            className="h-full bg-indigo-600 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-3 sm:px-5 pt-4 sm:pt-6 space-y-4 sm:space-y-5">
        {/* Question Card */}
        <motion.div
          key={currentQuestion}
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.2 }}
          className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 sm:p-7"
        >
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-3">
            Question {currentQuestion + 1}
          </span>

          <h2 className="text-base sm:text-lg font-bold text-slate-900 leading-relaxed break-words">
            {currentQ?.question}
          </h2>

          {currentQ?.questionImage && (
            <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200 p-2 sm:p-3">
              <img
                src={currentQ.questionImage}
                alt="Question illustration"
                className="max-w-full h-auto rounded-lg mx-auto"
                style={{ maxHeight: '340px' }}
              />
            </div>
          )}

          {/* Options */}
          <div className="mt-5 space-y-2.5">
            {currentQ?.options?.map((option, index) => {
              const selected = answers[currentQuestion] === index;
              const letter = String.fromCharCode(65 + index);
              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => handleAnswerSelect(currentQuestion, index)}
                  className={`w-full min-h-[54px] text-left p-3.5 sm:p-4 rounded-xl border-2 transition-all active:scale-[0.99] flex items-start gap-3 ${
                    selected
                      ? 'border-indigo-600 bg-indigo-50/70'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5 ${
                      selected
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {letter}
                  </span>
                  <span
                    className={`text-sm sm:text-base leading-snug break-words pt-0.5 ${
                      selected ? 'font-semibold text-indigo-950' : 'text-slate-800'
                    }`}
                  >
                    {option}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Nav Buttons */}
          <div className="mt-6 pt-5 border-t border-slate-100 flex items-center gap-3">
            <button
              type="button"
              onClick={() => setCurrentQuestion((q) => Math.max(0, q - 1))}
              disabled={currentQuestion === 0}
              className="flex-1 sm:flex-none min-h-[48px] px-5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              <ArrowLeft className="w-4 h-4" />
              Previous
            </button>

            <div className="hidden sm:block flex-1" />

            {currentQuestion === totalQuestions - 1 ? (
              <button
                type="button"
                onClick={() => handleSubmitTest('')}
                disabled={submitting}
                className="flex-1 sm:flex-none min-h-[48px] px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60 transition"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Submit Test
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setCurrentQuestion((q) => Math.min(totalQuestions - 1, q + 1))}
                className="flex-1 sm:flex-none min-h-[48px] px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition"
              >
                Next
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </motion.div>

        {/* Question Navigator */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="font-display text-sm font-bold text-slate-900">Question Navigator</h3>
            <div className="flex items-center gap-3 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                Answered
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-slate-200" />
                Pending
              </span>
            </div>
          </div>
          <div className="grid grid-cols-6 sm:grid-cols-10 gap-2">
            {questions.map((_, index) => {
              const isCurrent = currentQuestion === index;
              const isAnswered = answers[index] !== undefined;
              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => setCurrentQuestion(index)}
                  className={`h-10 rounded-lg text-xs sm:text-sm font-bold transition ${
                    isCurrent
                      ? 'bg-indigo-600 text-white ring-2 ring-indigo-300'
                      : isAnswered
                      ? 'bg-emerald-500 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {index + 1}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default MockTest;
