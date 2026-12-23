import { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  GraduationCap,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Target,
  TrendingUp,
  Trophy,
  User,
  XCircle,
} from 'lucide-react';
import { API_BASE_URL } from '../../config/api';

const formatDate = (dateString) => {
  if (!dateString) return '—';
  return new Date(dateString).toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

const formatDateTime = (dateString) => {
  if (!dateString) return '—';
  return new Date(dateString).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatDuration = (seconds) => {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}m ${rem.toString().padStart(2, '0')}s`;
};

const StudentDetailView = () => {
  const { studentId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [student, setStudent] = useState(null);
  const [summary, setSummary] = useState(null);
  const [enrolledCourses, setEnrolledCourses] = useState([]);
  const [testAttempts, setTestAttempts] = useState([]);
  const [courseFilter, setCourseFilter] = useState('all');
  const [expandedAttemptId, setExpandedAttemptId] = useState(null);
  const [loading, setLoading] = useState(true);

  const isAdmin = user.isAuthenticated && user.role === 'admin';

  useEffect(() => {
    if (!isAdmin) {
      navigate('/login');
      return;
    }
    fetchStudentDetails();
  }, [studentId, isAdmin, navigate]);

  const fetchStudentDetails = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/admin/students/${studentId}`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });

      if (response.ok) {
        const data = await response.json();
        setStudent(data.data.student);
        setSummary(data.data.summary || null);
        setEnrolledCourses(data.data.enrolledCoursesDetailed || []);
        setTestAttempts(data.data.testAttempts || []);
      } else {
        const errorData = await response.json().catch(() => ({}));
        alert(`Failed to fetch student details: ${errorData.message || 'Unknown error'}`);
        navigate('/admin/students');
      }
    } catch (error) {
      alert(`Error fetching student details: ${error.message}`);
      navigate('/admin/students');
    } finally {
      setLoading(false);
    }
  };

  const courseFilterOptions = useMemo(() => {
    const map = new Map();
    testAttempts.forEach((a) => {
      if (!map.has(a.courseId)) {
        map.set(a.courseId, a.courseTitle);
      }
    });
    return [...map.entries()].map(([id, title]) => ({ id, title }));
  }, [testAttempts]);

  const filteredAttempts = useMemo(() => {
    if (courseFilter === 'all') return testAttempts;
    return testAttempts.filter((a) => a.courseId === courseFilter);
  }, [testAttempts, courseFilter]);

  if (!isAdmin) return null;

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3">
        <div className="animate-spin rounded-full h-10 w-10 border-4 border-indigo-200 border-t-indigo-600" />
        <p className="text-sm text-slate-500 font-medium">Loading student report...</p>
      </div>
    );
  }

  if (!student) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center bg-white rounded-2xl border border-slate-200 p-8 max-w-sm w-full">
          <h2 className="text-xl font-bold text-slate-900">Student not found</h2>
          <button
            onClick={() => navigate('/admin/students')}
            className="mt-4 px-5 py-2.5 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700"
          >
            Back to Students
          </button>
        </div>
      </div>
    );
  }

  const displayName =
    student.profile?.name || student.googleProfile?.name || student.email || 'Unknown Student';
  const studentClass = student.profile?.studentClass || '';
  const googleName = student.googleProfile?.name || '';
  const email = student.googleProfile?.email || student.email || 'No email';

  const totalAttempts = summary?.totalAttempts ?? testAttempts.length;
  const averageScore = summary?.averageScore ?? 0;
  const bestScore = summary?.bestScore ?? 0;
  const totalStudyMinutes = summary?.totalStudyMinutes ?? 0;
  const totalTestTimeSeconds = summary?.totalTestTimeSeconds ?? 0;

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Header */}
        <div className="mb-6">
          <button
            onClick={() => navigate('/admin/students')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600 mb-3"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Students
          </button>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Student Performance Report
          </h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Profile Card */}
          <div className="lg:col-span-4 xl:col-span-3 space-y-5">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 text-center"
            >
              <div className="mx-auto h-20 w-20 mb-4">
                {student.googleProfile?.photoUrl ? (
                  <img
                    className="h-20 w-20 rounded-full object-cover ring-4 ring-indigo-50 mx-auto"
                    src={student.googleProfile.photoUrl}
                    alt={displayName}
                  />
                ) : (
                  <div className="h-20 w-20 rounded-full bg-indigo-100 flex items-center justify-center mx-auto">
                    <User className="h-10 w-10 text-indigo-600" />
                  </div>
                )}
              </div>

              <h2 className="text-lg font-bold text-slate-900 break-words">{displayName}</h2>

              {studentClass && (
                <div className="mt-2 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold">
                  <GraduationCap className="h-3.5 w-3.5" />
                  {studentClass}
                </div>
              )}

              {googleName && googleName !== displayName && (
                <p className="text-xs text-slate-400 mt-2">Google account: {googleName}</p>
              )}

              <div className="mt-4 pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                <div className="flex items-center justify-center gap-1.5 break-all">
                  <Mail className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
                  <span>{email}</span>
                </div>
                <div className="flex items-center justify-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
                  <span>Joined {formatDate(student.createdAt)}</span>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <div className="p-3 bg-indigo-50 rounded-xl">
                  <div className="text-xl font-extrabold text-indigo-700 tabular-nums">
                    {enrolledCourses.length}
                  </div>
                  <div className="text-[11px] font-medium text-indigo-600">Courses</div>
                </div>
                <div className="p-3 bg-emerald-50 rounded-xl">
                  <div className="text-xl font-extrabold text-emerald-700 tabular-nums">
                    {totalAttempts}
                  </div>
                  <div className="text-[11px] font-medium text-emerald-600">Total Attempts</div>
                </div>
              </div>
            </motion.div>
          </div>

          {/* Right: Overview + Courses + ALL Test Attempts */}
          <div className="lg:col-span-8 xl:col-span-9 space-y-6">
            {/* Overview Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                <div className="w-9 h-9 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center mb-2">
                  <Trophy className="h-4 w-4" />
                </div>
                <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
                  {averageScore}%
                </div>
                <div className="text-xs text-slate-500">Average Score</div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-2">
                  <Award className="h-4 w-4" />
                </div>
                <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
                  {bestScore}%
                </div>
                <div className="text-xs text-slate-500">Best Score</div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-2">
                  <Target className="h-4 w-4" />
                </div>
                <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
                  {summary?.uniqueChaptersAttempted ?? 0}
                </div>
                <div className="text-xs text-slate-500">Chapters Tested</div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-2">
                  <Clock className="h-4 w-4" />
                </div>
                <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
                  {formatDuration(totalTestTimeSeconds)}
                </div>
                <div className="text-xs text-slate-500">
                  Test Time ({totalStudyMinutes}m study)
                </div>
              </div>
            </div>

            {/* Suspicious Activity Summary Banner */}
            {(summary?.flaggedAttemptsCount || 0) > 0 && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center flex-shrink-0">
                  <ShieldAlert className="h-5 w-5" />
                </div>
                <div className="text-sm text-amber-900">
                  <p className="font-bold">
                    Suspicious Activity Detected ({summary.flaggedAttemptsCount}{' '}
                    {summary.flaggedAttemptsCount === 1 ? 'attempt' : 'attempts'} flagged)
                  </p>
                  <p className="text-xs text-amber-800 mt-0.5">
                    Total tab/app switches recorded across all mock tests:{' '}
                    <strong>{summary.totalTabSwitches || 0}</strong>. Expand any flagged attempt below to view exact timestamps.
                  </p>
                </div>
              </div>
            )}

            {/* Enrolled Courses */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 sm:p-6">
              <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-indigo-600" />
                Enrolled Courses ({enrolledCourses.length})
              </h3>
              {enrolledCourses.length > 0 ? (
                <div className="space-y-3">
                  {enrolledCourses.map((course, idx) => (
                    <div
                      key={course.courseId || idx}
                      className="p-4 border border-slate-200 rounded-xl bg-slate-50/50"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                        <div className="min-w-0">
                          <h4 className="font-semibold text-slate-900 text-sm sm:text-base break-words">
                            {course.title}
                            {course.isDeleted && (
                              <span className="ml-2 px-2 py-0.5 text-[10px] rounded-full bg-red-100 text-red-700 font-bold">
                                Deleted
                              </span>
                            )}
                          </h4>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Enrolled {formatDate(course.enrolledAt)} &middot; {course.attemptsCount}{' '}
                            {course.attemptsCount === 1 ? 'attempt' : 'attempts'}
                            {course.attemptsCount > 0 ? ` • Avg ${course.averageScore}%` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <span
                            className={`px-2.5 py-0.5 text-xs font-semibold rounded-full ${
                              course.enrollmentStatus === 'purchased'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-blue-100 text-blue-700'
                            }`}
                          >
                            {course.enrollmentStatus}
                          </span>
                          <span className="text-sm font-bold text-slate-900 tabular-nums">
                            ₹{course.amount}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 mt-2">
                        <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-indigo-600 rounded-full"
                            style={{ width: `${course.progress}%` }}
                          />
                        </div>
                        <span className="text-xs font-semibold text-slate-600 tabular-nums whitespace-nowrap">
                          {course.progress}% ({course.completedChaptersCount}/{course.totalChapters} ch)
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500 text-center py-6">
                  This student has not enrolled in any courses yet.
                </p>
              )}
            </div>

            {/* ALL Test Attempts */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <TrendingUp className="h-5 w-5 text-indigo-600" />
                    All Test Attempts ({filteredAttempts.length})
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Click any attempt to inspect every question, student answer, and correct answer.
                  </p>
                </div>

                {courseFilterOptions.length > 1 && (
                  <select
                    value={courseFilter}
                    onChange={(e) => setCourseFilter(e.target.value)}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="all">All Courses</option>
                    {courseFilterOptions.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {filteredAttempts.length > 0 ? (
                <div className="space-y-3">
                  {filteredAttempts.map((test) => {
                    const isExpanded = expandedAttemptId === test._id;
                    const passed = test.score >= 60;
                    return (
                      <div
                        key={test._id}
                        className="border border-slate-200 rounded-xl overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedAttemptId(isExpanded ? null : test._id)
                          }
                          className="w-full p-4 bg-white hover:bg-slate-50 transition-colors text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-slate-900 text-sm sm:text-base break-words">
                                {test.chapterTitle}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold">
                                Attempt #{test.attemptNumber}
                              </span>
                              {test.isBest && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-bold uppercase">
                                  Best
                                </span>
                              )}
                              {test.rank && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                                  <Trophy className="h-3 w-3" />
                                  Rank #{test.rank} of {test.totalParticipants}
                                </span>
                              )}
                              {test.autoSubmittedReason === 'tab_switch_limit' && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[11px] font-bold">
                                  <ShieldAlert className="h-3 w-3" />
                                  Auto-Submitted (Tab Limit)
                                </span>
                              )}
                              {(test.tabSwitchCount || 0) > 0 && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                                  <AlertTriangle className="h-3 w-3" />
                                  {test.tabSwitchCount} Tab {test.tabSwitchCount === 1 ? 'Switch' : 'Switches'}
                                </span>
                              )}
                              {(test.copyAttemptCount || 0) > 0 && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-100 text-orange-800 text-[11px] font-bold">
                                  {test.copyAttemptCount} Copy {test.copyAttemptCount === 1 ? 'Attempt' : 'Attempts'}
                                </span>
                              )}
                              {!(test.tabSwitchCount > 0) &&
                                !(test.copyAttemptCount > 0) &&
                                test.autoSubmittedReason !== 'tab_switch_limit' && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                                    <ShieldCheck className="h-3 w-3" />
                                    Clean
                                  </span>
                                )}
                            </div>

                            <p className="text-xs text-slate-500 mt-1">
                              {test.courseTitle}
                              {test.subjectTitle ? ` • ${test.subjectTitle}` : ''}
                              {' • '}
                              {formatDateTime(test.completedAt)}
                            </p>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-4 flex-shrink-0">
                            <div className="text-left sm:text-right">
                              <div
                                className={`text-lg font-extrabold tabular-nums ${
                                  passed ? 'text-emerald-600' : 'text-red-600'
                                }`}
                              >
                                {test.score}%
                              </div>
                              <div className="text-xs text-slate-500 tabular-nums">
                                {test.correctAnswers}/{test.totalQuestions} correct &middot;{' '}
                                {formatDuration(test.timeSpent)}
                              </div>
                            </div>
                            {isExpanded ? (
                              <ChevronUp className="h-5 w-5 text-slate-400" />
                            ) : (
                              <ChevronDown className="h-5 w-5 text-slate-400" />
                            )}
                          </div>
                        </button>

                        {/* Expandable Question-by-Question Answer Sheet */}
                        <AnimatePresence initial={false}>
                          {isExpanded && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.2 }}
                              className="overflow-hidden border-t border-slate-200 bg-slate-50"
                            >
                              <div className="p-4 space-y-2.5">
                                {Array.isArray(test.violationLog) && test.violationLog.length > 0 && (
                                  <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3">
                                    <p className="text-xs font-bold text-amber-900 flex items-center gap-1.5 mb-2">
                                      <ShieldAlert className="h-3.5 w-3.5 text-amber-700" />
                                      Activity / Integrity Log ({test.violationLog.length})
                                    </p>
                                    <div className="space-y-1">
                                      {test.violationLog.map((ev, eIdx) => (
                                        <div
                                          key={eIdx}
                                          className="flex items-center justify-between text-[11px] text-amber-900 bg-white/80 rounded-lg px-2.5 py-1.5 border border-amber-100"
                                        >
                                          <span className="font-semibold">
                                            {ev.type === 'tab_switch'
                                              ? `Tab / app switch${ev.awaySeconds ? ` (away ${ev.awaySeconds}s)` : ''}`
                                              : ev.type === 'copy_attempt'
                                              ? 'Copy / shortcut blocked'
                                              : 'Fullscreen exited'}
                                          </span>
                                          <span className="text-amber-700 tabular-nums">
                                            {formatDateTime(ev.at)}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                                {test.detailedAnswers && test.detailedAnswers.length > 0 ? (
                                  test.detailedAnswers.map((ans, qIdx) => (
                                    <div
                                      key={ans.questionId || qIdx}
                                      className="bg-white rounded-lg border border-slate-200 p-3 flex items-start gap-2.5"
                                    >
                                      {ans.isCorrect ? (
                                        <CheckCircle2 className="h-4 w-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                                      ) : (
                                        <XCircle className="h-4 w-4 text-red-500 mt-0.5 flex-shrink-0" />
                                      )}
                                      <div className="min-w-0 flex-1 text-xs sm:text-sm">
                                        <p className="font-semibold text-slate-900 break-words">
                                          Q{qIdx + 1}. {ans.question}
                                        </p>
                                        <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                                          <span
                                            className={
                                              ans.isCorrect
                                                ? 'text-emerald-700 font-medium'
                                                : 'text-red-600 font-medium'
                                            }
                                          >
                                            Student answer: {ans.selectedAnswer}
                                          </span>
                                          {ans.correctAnswer && !ans.isCorrect && (
                                            <span className="text-emerald-700 font-medium">
                                              Correct answer: {ans.correctAnswer}
                                            </span>
                                          )}
                                        </div>
                                        {ans.explanation && (
                                          <p className="mt-1.5 text-xs text-slate-500">
                                            Explanation: {ans.explanation}
                                          </p>
                                        )}
                                      </div>
                                    </div>
                                  ))
                                ) : (
                                  <p className="text-xs text-slate-500">
                                    No individual answer breakdown stored for this attempt.
                                  </p>
                                )}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-10">
                  <TrendingUp className="mx-auto h-10 w-10 text-slate-300" />
                  <h4 className="mt-2 text-sm font-semibold text-slate-900">
                    No test attempts yet
                  </h4>
                  <p className="mt-1 text-xs text-slate-500">
                    This student hasn&apos;t submitted any mock tests yet.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StudentDetailView;
