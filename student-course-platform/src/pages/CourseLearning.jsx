import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  HelpCircle,
  List,
  Lock,
  Maximize2,
  Minimize2,
  PlayCircle,
  RotateCcw,
  X,
} from 'lucide-react';
import { API_BASE_URL } from '../config/api';
import SecurePDFViewer from '../components/student/SecurePDFViewer';
import progressService from '../services/progressService';

function CourseLearning() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const [course, setCourse] = useState(null);
  const [currentSubject, setCurrentSubject] = useState(0);
  const [currentChapter, setCurrentChapter] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showMobileChapters, setShowMobileChapters] = useState(false);
  const [mobileTab, setMobileTab] = useState('quiz'); // quiz | notes
  const [progress, setProgress] = useState(null);
  const [expandedSubjects, setExpandedSubjects] = useState({ 0: true });

  useEffect(() => {
    fetchCourse();
    fetchProgress();
  }, [courseId]);

  const fetchCourse = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setError('Please sign in again to open this course.');
        return;
      }

      const response = await fetch(`${API_BASE_URL}/api/protected/student/course/${courseId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const data = await response.json();
        if (!data.data?.course) {
          setError('Course details are currently unavailable.');
          return;
        }
        setCourse(data.data.course);
        if (data.data.course.subjects?.length > 0) {
          setExpandedSubjects({ 0: true });
        }
      } else if (response.status === 410) {
        const errorData = await response.json().catch(() => ({}));
        if (errorData.code === 'COURSE_DELETED') {
          setError('This course has been removed by the administrator.');
        } else if (errorData.code === 'COURSE_EXPIRED') {
          setError('This course has expired and is no longer available.');
        } else {
          setError(errorData.message || 'Course is no longer available.');
        }
      } else if (response.status === 403) {
        setError('You are not enrolled in this course yet.');
      } else if (response.status === 404) {
        setError('Course not found.');
      } else {
        const errorData = await response.json().catch(() => ({}));
        setError(errorData.message || `Could not load course (Error ${response.status}).`);
      }
    } catch (err) {
      console.error('Course fetch error:', err);
      setError('Network error. Please check your internet connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const fetchProgress = async () => {
    try {
      const progressData = await progressService.getCourseProgress(courseId);
      setProgress(progressData.data?.progress || null);
    } catch (err) {
      console.error('Failed to fetch progress:', err);
      setProgress(null);
    }
  };

  const handleChapterSelect = (subjectIndex, chapterIndex) => {
    setCurrentSubject(subjectIndex);
    setCurrentChapter(chapterIndex);
    setExpandedSubjects((prev) => ({ ...prev, [subjectIndex]: true }));
    setShowMobileChapters(false);
    setMobileTab('quiz');

    const chapter = course?.subjects?.[subjectIndex]?.chapters?.[chapterIndex];
    if (chapter?._id) {
      const alreadyCompleted = progress?.completedChapters?.includes(chapter._id);
      if (!alreadyCompleted) {
        progressService
          .updateChapterProgress(courseId, chapter._id, 0)
          .then((res) => {
            if (res?.data?.progress) {
              setProgress(res.data.progress);
            }
          })
          .catch((err) => console.error('Failed to mark chapter access:', err));
      }
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePrevChapter = () => {
    if (currentChapter > 0) {
      handleChapterSelect(currentSubject, currentChapter - 1);
    } else if (currentSubject > 0) {
      const prevSubjectChapters = course.subjects[currentSubject - 1]?.chapters?.length || 1;
      handleChapterSelect(currentSubject - 1, prevSubjectChapters - 1);
    }
  };

  const handleNextChapter = () => {
    const currentChaptersLen = course?.subjects?.[currentSubject]?.chapters?.length || 0;
    if (currentChapter < currentChaptersLen - 1) {
      handleChapterSelect(currentSubject, currentChapter + 1);
    } else if (currentSubject < (course?.subjects?.length || 0) - 1) {
      handleChapterSelect(currentSubject + 1, 0);
    }
  };

  const handleResetProgress = async () => {
    if (
      !window.confirm(
        'Reset all progress for this course? This clears completed chapters and test scores.'
      )
    ) {
      return;
    }
    try {
      await progressService.resetCourseProgress(courseId);
      await fetchProgress();
    } catch (err) {
      console.error('Reset progress failed:', err);
      alert('Failed to reset progress. Please try again.');
    }
  };

  const toggleSubject = (subjectIndex) => {
    setExpandedSubjects((prev) => ({
      ...prev,
      [subjectIndex]: !prev[subjectIndex],
    }));
  };

  const handleStartMockTest = () => {
    navigate(
      `/student/course/${courseId}/subject/${currentSubject}/chapter/${currentChapter}/test`
    );
  };

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-56px)] lg:min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 p-6">
        <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
        <p className="text-sm font-medium text-slate-600">Opening your course...</p>
      </div>
    );
  }

  if (error) {
    const isExpired = error.toLowerCase().includes('expired');
    return (
      <div className="min-h-[calc(100vh-56px)] lg:min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 max-w-md w-full text-center">
          <div
            className={`w-14 h-14 mx-auto mb-4 rounded-2xl flex items-center justify-center ${
              isExpired ? 'bg-amber-50 text-amber-600' : 'bg-red-50 text-red-600'
            }`}
          >
            {isExpired ? <Clock className="w-7 h-7" /> : <X className="w-7 h-7" />}
          </div>
          <h2 className="font-display text-xl font-bold text-slate-900 mb-2">
            {isExpired ? 'Course Expired' : 'Course Unavailable'}
          </h2>
          <p className="text-sm text-slate-600 mb-6 leading-relaxed">{error}</p>
          <button
            type="button"
            onClick={() => navigate('/student/my-courses')}
            className="w-full min-h-[46px] px-5 py-3 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl transition"
          >
            Back to My Courses
          </button>
        </div>
      </div>
    );
  }

  const activeSubject = course?.subjects?.[currentSubject];
  const activeChapter = activeSubject?.chapters?.[currentChapter];
  const hasPdf = Boolean(activeChapter?.hasPdf || activeChapter?.pdf);
  const questionCount = activeChapter?.questionCount ?? activeChapter?.questions?.length ?? 0;
  const testDurationLabel = `${
    Number(activeChapter?.testDuration) > 0 ? activeChapter.testDuration : 30
  } min total`;
  const maxAttemptsValue =
    Number(activeChapter?.maxAttempts) > 0 ? Math.floor(Number(activeChapter.maxAttempts)) : 0;
  const maxAttemptsLabel =
    maxAttemptsValue > 0
      ? `Max ${maxAttemptsValue} ${maxAttemptsValue === 1 ? 'attempt' : 'attempts'}`
      : 'Unlimited attempts';
  const overallProgress = Math.min(100, progress?.overallProgress || 0);
  const isFirstChapter = currentSubject === 0 && currentChapter === 0;
  const isLastChapter =
    currentSubject === (course?.subjects?.length || 1) - 1 &&
    currentChapter === (activeSubject?.chapters?.length || 1) - 1;

  const totalChapters =
    course?.subjects?.reduce((sum, s) => sum + (s.chapters?.length || 0), 0) || 0;
  const completedCount = progress?.completedChapters?.length || 0;

  /* Reusable Chapter List */
  const ChapterList = () => (
    <div className="space-y-2.5">
      {course?.subjects?.map((subject, sIdx) => {
        const isExpanded = Boolean(expandedSubjects[sIdx]);
        const subjectChapters = subject.chapters || [];
        const subjectDone = subjectChapters.filter((ch) =>
          progress?.completedChapters?.includes(ch._id)
        ).length;

        return (
          <div
            key={subject._id || sIdx}
            className="rounded-xl border border-slate-200 bg-white overflow-hidden"
          >
            <button
              type="button"
              onClick={() => toggleSubject(sIdx)}
              className="w-full min-h-[50px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left bg-slate-50 hover:bg-slate-100 transition-colors"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">{subject.title}</p>
                <p className="text-[11px] font-medium text-slate-500">
                  {subjectDone}/{subjectChapters.length} done
                </p>
              </div>
              {isExpanded ? (
                <ChevronUp className="w-4 h-4 text-slate-500 flex-shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-500 flex-shrink-0" />
              )}
            </button>

            {isExpanded && (
              <div className="divide-y divide-slate-100">
                {subjectChapters.map((chapter, cIdx) => {
                  const isActive = currentSubject === sIdx && currentChapter === cIdx;
                  const isDone = progress?.completedChapters?.includes(chapter._id);
                  const chQuestions = chapter.questionCount ?? chapter.questions?.length ?? 0;

                  return (
                    <button
                      key={chapter._id || cIdx}
                      type="button"
                      onClick={() => handleChapterSelect(sIdx, cIdx)}
                      className={`w-full min-h-[48px] px-3.5 py-2.5 flex items-center gap-3 text-left transition-colors ${
                        isActive
                          ? 'bg-indigo-50 text-indigo-900 border-l-[3px] border-indigo-600'
                          : 'hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <CheckCircle2
                        className={`w-4 h-4 flex-shrink-0 ${
                          isDone
                            ? 'text-emerald-500'
                            : isActive
                            ? 'text-indigo-500'
                            : 'text-slate-300'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm leading-snug line-clamp-2 ${
                            isActive ? 'font-semibold text-indigo-900' : 'font-medium text-slate-800'
                          }`}
                        >
                          {cIdx + 1}. {chapter.title}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500">
                          {(chapter.hasPdf || chapter.pdf) && <span>Notes</span>}
                          {chQuestions > 0 && <span>{chQuestions} Qs</span>}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-[calc(100vh-56px)] lg:min-h-screen bg-slate-50 text-slate-900 pb-24 lg:pb-10">
      {/* ==================== STICKY STUDY HEADER ==================== */}
      {!isFullscreen && (
        <header className="sticky top-14 lg:top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-3 sm:px-5 py-2.5 sm:py-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => navigate('/student/my-courses')}
                  aria-label="Back to my courses"
                  className="w-10 h-10 flex items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 active:bg-slate-200 transition flex-shrink-0"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="min-w-0 flex-1">
                  <h1 className="font-display text-sm sm:text-base lg:text-lg font-bold text-slate-900 truncate">
                    {course?.title}
                  </h1>
                  <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                    {activeSubject?.title} &middot; Chapter {currentChapter + 1}
                  </p>
                </div>
              </div>

              {/* Right Controls */}
              <div className="flex items-center gap-2 flex-shrink-0">
                {/* Progress badge (desktop) */}
                <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-50 border border-indigo-100 text-xs font-semibold text-indigo-700">
                  <span>{overallProgress}% complete</span>
                  <span className="text-indigo-300">|</span>
                  <span>
                    {completedCount}/{totalChapters}
                  </span>
                </div>

                {/* Reset button (desktop) */}
                <button
                  type="button"
                  onClick={handleResetProgress}
                  title="Reset progress"
                  aria-label="Reset progress"
                  className="hidden lg:flex w-9 h-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>

                {/* Mobile Chapters Button */}
                <button
                  type="button"
                  onClick={() => setShowMobileChapters(true)}
                  className="lg:hidden inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white text-xs font-semibold shadow-sm transition"
                >
                  <List className="w-4 h-4" />
                  Chapters
                </button>
              </div>
            </div>
          </div>

          {/* Slim Live Progress Bar */}
          <div className="h-1 w-full bg-slate-100">
            <div
              className="h-full bg-indigo-600 transition-all duration-500"
              style={{ width: `${overallProgress}%` }}
            />
          </div>
        </header>
      )}

      {/* ==================== MOBILE CHAPTERS DRAWER ==================== */}
      <AnimatePresence>
        {showMobileChapters && !isFullscreen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowMobileChapters(false)}
              className="lg:hidden fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'tween', duration: 0.25 }}
              className="lg:hidden fixed inset-x-0 bottom-0 z-50 max-h-[82vh] bg-white rounded-t-3xl shadow-2xl flex flex-col"
            >
              {/* Drag handle */}
              <div className="flex justify-center pt-2.5 pb-1">
                <div className="w-10 h-1 rounded-full bg-slate-300" />
              </div>

              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">Chapters</h2>
                  <p className="text-xs text-slate-500">
                    {completedCount} of {totalChapters} completed ({overallProgress}%)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMobileChapters(false)}
                  aria-label="Close chapters"
                  className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 overflow-y-auto flex-1">
                <ChapterList />

                <button
                  type="button"
                  onClick={() => {
                    setShowMobileChapters(false);
                    handleResetProgress();
                  }}
                  className="mt-5 w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-semibold flex items-center justify-center gap-2"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Course Progress
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* ==================== MAIN CONTENT ==================== */}
      <div className="max-w-7xl mx-auto px-3 sm:px-5 pt-4 lg:pt-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6">
          {/* Desktop Chapters Sidebar */}
          {!isFullscreen && (
            <aside className="hidden lg:block lg:col-span-4 xl:col-span-3">
              <div className="sticky top-[88px] max-h-[calc(100vh-110px)] overflow-y-auto pr-1">
                <div className="flex items-center gap-2 mb-3 px-1">
                  <BookOpen className="w-4 h-4 text-indigo-600" />
                  <h2 className="font-display text-sm font-bold uppercase tracking-wider text-slate-700">
                    Course Content
                  </h2>
                </div>
                <ChapterList />
              </div>
            </aside>
          )}

          {/* Study Workspace */}
          <main className={isFullscreen ? 'col-span-full' : 'col-span-1 lg:col-span-8 xl:col-span-9'}>
            {activeChapter && (
              <motion.div
                key={`${currentSubject}-${currentChapter}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className="space-y-4 sm:space-y-5"
              >
                {/* Chapter Info Card */}
                {!isFullscreen && (
                  <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 sm:p-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1.5">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-semibold">
                            {activeSubject?.title}
                          </span>
                          <span className="text-[11px] font-medium text-slate-400">
                            Chapter {currentChapter + 1} of {activeSubject?.chapters?.length || 0}
                          </span>
                        </div>
                        <h2 className="font-display text-lg sm:text-2xl font-extrabold text-slate-900 leading-snug">
                          {activeChapter.title}
                        </h2>
                        {activeChapter.description && (
                          <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                            {activeChapter.description}
                          </p>
                        )}
                      </div>

                      {questionCount > 0 && (
                        <button
                          type="button"
                          onClick={handleStartMockTest}
                          className="hidden sm:inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm whitespace-nowrap flex-shrink-0 transition"
                        >
                          <PlayCircle className="w-4 h-4" />
                          Take Quiz ({questionCount})
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Mobile Quiz / Notes Tab Switcher (easy one-tap switching!) */}
                {!isFullscreen && (
                  <div className="lg:hidden grid grid-cols-2 p-1 rounded-xl bg-slate-200/80">
                    <button
                      type="button"
                      onClick={() => setMobileTab('quiz')}
                      className={`min-h-[44px] rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition ${
                        mobileTab === 'quiz'
                          ? 'bg-white text-indigo-700 shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      <HelpCircle className="w-4 h-4" />
                      Mock Test {questionCount > 0 ? `(${questionCount})` : ''}
                    </button>
                    <button
                      type="button"
                      onClick={() => setMobileTab('notes')}
                      className={`min-h-[44px] rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition ${
                        mobileTab === 'notes'
                          ? 'bg-white text-indigo-700 shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      <FileText className="w-4 h-4" />
                      Study Notes
                    </button>
                  </div>
                )}

                {/* Chapter Mock Test Card */}
                {!isFullscreen && (
                  <div
                    className={`${
                      mobileTab === 'quiz' ? 'block' : 'hidden lg:block'
                    } bg-gradient-to-br from-indigo-600 to-violet-600 rounded-2xl p-5 sm:p-6 text-white shadow-md shadow-indigo-600/15`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-xs font-semibold mb-2.5">
                          <HelpCircle className="w-3.5 h-3.5" />
                          Chapter Practice Quiz
                        </div>
                        <h3 className="font-display text-lg sm:text-xl font-extrabold">
                          {questionCount > 0
                            ? `Ready to test your knowledge?`
                            : 'No questions added yet'}
                        </h3>
                        <p className="text-sm text-indigo-100 mt-1">
                          {questionCount > 0
                            ? `Practice ${questionCount} ${
                                questionCount === 1 ? 'question' : 'questions'
                              }${testDurationLabel ? ` (${testDurationLabel})` : ''} · ${maxAttemptsLabel} · Instant explanations & class rank.`
                            : 'Quiz questions for this chapter will appear here once added.'}
                        </p>
                      </div>

                      {questionCount > 0 && (
                        <button
                          type="button"
                          onClick={handleStartMockTest}
                          className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-white hover:bg-indigo-50 active:scale-[0.98] text-indigo-700 text-sm font-bold flex items-center justify-center gap-2 shadow-sm whitespace-nowrap transition"
                        >
                          <PlayCircle className="w-5 h-5" />
                          Start Mock Test
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* PDF Study Material Card */}
                <div
                  className={`${
                    mobileTab === 'notes' || isFullscreen ? 'block' : 'hidden lg:block'
                  } ${
                    isFullscreen
                      ? 'fixed inset-0 z-50 bg-white flex flex-col'
                      : 'bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden'
                  }`}
                >
                  <div className="px-3.5 sm:px-5 py-2.5 sm:py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-white flex-shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                      <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 truncate">
                        {isFullscreen ? activeChapter.title : 'Study Material (PDF)'}
                      </h3>
                    </div>

                    {hasPdf && (
                      <button
                        type="button"
                        onClick={() => setIsFullscreen((v) => !v)}
                        aria-label={isFullscreen ? 'Exit fullscreen' : 'Open fullscreen'}
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition flex-shrink-0"
                      >
                        {isFullscreen ? (
                          <>
                            <Minimize2 className="w-3.5 h-3.5" />
                            <span>Exit</span>
                          </>
                        ) : (
                          <>
                            <Maximize2 className="w-3.5 h-3.5" />
                            <span>Fullscreen</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {hasPdf ? (
                    <div className={isFullscreen ? 'flex-1 flex flex-col min-h-0' : ''}>
                      <SecurePDFViewer
                        pdfUrl={`${API_BASE_URL}/api/protected/pdf-viewer/${courseId}/${currentSubject}/${currentChapter}`}
                        className={
                          isFullscreen
                            ? 'flex-1 min-h-0 rounded-none border-0'
                            : 'h-[62vh] sm:h-[68vh] lg:h-[72vh] rounded-none border-0'
                        }
                        courseId={courseId}
                        chapterId={activeChapter._id}
                      />
                      <div className="px-3.5 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" />
                          Protected view-only notes
                        </span>
                        <span className="font-medium">
                          Ch {currentChapter + 1}/{activeSubject?.chapters?.length || 0}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="py-16 px-6 text-center bg-slate-50">
                      <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center mx-auto mb-3 text-slate-400">
                        <FileText className="w-6 h-6" />
                      </div>
                      <p className="font-semibold text-slate-700 text-sm">
                        No PDF notes for this chapter yet
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        {questionCount > 0
                          ? 'You can still practice the chapter mock test above!'
                          : 'Check back soon for study material.'}
                      </p>
                    </div>
                  )}
                </div>

                {/* Desktop Prev / Next Chapter Row */}
                {!isFullscreen && (
                  <div className="hidden lg:flex items-center justify-between gap-4 pt-1">
                    <button
                      type="button"
                      onClick={handlePrevChapter}
                      disabled={isFirstChapter}
                      className="min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed transition"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      Previous Chapter
                    </button>
                    <button
                      type="button"
                      onClick={handleNextChapter}
                      disabled={isLastChapter}
                      className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-indigo-600 text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed transition"
                    >
                      Next Chapter
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </motion.div>
            )}
          </main>
        </div>
      </div>

      {/* ==================== MOBILE STICKY BOTTOM CHAPTER NAV ==================== */}
      {!isFullscreen && activeChapter && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 px-3 py-2.5 shadow-[0_-4px_16px_rgba(15,23,42,0.06)]">
          <div className="flex items-center gap-2.5 max-w-lg mx-auto">
            <button
              type="button"
              onClick={handlePrevChapter}
              disabled={isFirstChapter}
              className="flex-1 min-h-[46px] px-3 rounded-xl border border-slate-300 bg-white active:bg-slate-100 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              <ArrowLeft className="w-4 h-4" />
              Prev
            </button>
            <button
              type="button"
              onClick={() => setShowMobileChapters(true)}
              className="min-h-[46px] px-3.5 rounded-xl bg-slate-100 active:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap"
            >
              {currentChapter + 1}/{activeSubject?.chapters?.length || 0}
            </button>
            <button
              type="button"
              onClick={handleNextChapter}
              disabled={isLastChapter}
              className="flex-1 min-h-[46px] px-3 rounded-xl bg-indigo-600 active:bg-indigo-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              Next
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default CourseLearning;
