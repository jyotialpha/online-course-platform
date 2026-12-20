import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Play,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../config/api';
import progressService from '../services/progressService';

const getChapterCount = (subjects) =>
  subjects?.reduce((total, subject) => total + (subject.chapters?.length || 0), 0) || 0;

const getQuestionCount = (subjects) =>
  subjects?.reduce(
    (total, subject) =>
      total +
      (subject.chapters?.reduce(
        (chTotal, chapter) => chTotal + (chapter.questionCount ?? chapter.questions?.length ?? 0),
        0
      ) || 0),
    0
  ) || 0;

function StudentDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({ totalCourses: 0, enrolledCourses: 0 });
  const [recentCourses, setRecentCourses] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [courseProgress, setCourseProgress] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
    fetchAnalytics();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const token = localStorage.getItem('token');
      const [allCoursesRes, myCoursesRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/public/courses?limit=50`),
        fetch(`${API_BASE_URL}/api/protected/student/my-courses`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      if (allCoursesRes.ok && myCoursesRes.ok) {
        const allCoursesData = await allCoursesRes.json();
        const myCoursesData = await myCoursesRes.json();

        const visibleAll = (allCoursesData.data?.courses || []).filter(
          (c) => c && c._id && c.isDeleted !== true && c.status !== 'deleted'
        );
        const visibleMine = (myCoursesData.data?.courses || []).filter(
          (c) =>
            c &&
            c._id &&
            c._id !== 'deleted' &&
            c._id !== 'error' &&
            c.isDeleted !== true &&
            c.status !== 'deleted' &&
            c.enrollmentDetails?.status !== 'deleted'
        );

        setStats({
          totalCourses: visibleAll.length,
          enrolledCourses: visibleMine.length,
        });

        const top = visibleMine.slice(0, 3);
        setRecentCourses(top);

        const progressResults = await Promise.all(
          top.map(async (course) => {
            try {
              const p = await progressService.getCourseProgress(course._id);
              return { courseId: course._id, progress: p.data.progress };
            } catch {
              return { courseId: course._id, progress: null };
            }
          })
        );

        const map = {};
        progressResults.forEach(({ courseId, progress }) => {
          map[courseId] = progress;
        });
        setCourseProgress(map);
      }
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchAnalytics = async () => {
    try {
      const analyticsData = await progressService.getAnalytics();
      setAnalytics(analyticsData.data);
    } catch (error) {
      console.error('Error fetching analytics:', error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-56px)] lg:min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
        <p className="text-sm font-medium text-slate-500">Loading your dashboard...</p>
      </div>
    );
  }

  const studentName = user.googleProfile?.name || user.username || 'Student';
  const firstName = studentName.split(' ')[0];

  return (
    <div className="min-h-[calc(100vh-56px)] lg:min-h-screen bg-slate-50 text-slate-900 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-6 sm:space-y-8">
        {/* Welcome Header */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 truncate">
              Hi, {firstName}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Ready to learn something new today?
            </p>
          </div>
          <Link
            to="/student/courses"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm transition self-start sm:self-auto"
          >
            <BookOpen className="w-4 h-4" />
            Explore Courses
          </Link>
        </motion.div>

        {/* Continue Learning (Top Priority) */}
        {recentCourses.length > 0 ? (
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2">
                <Play className="w-4 h-4 text-indigo-600 fill-indigo-600" />
                Continue Learning
              </h2>
              <Link
                to="/student/my-courses"
                className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
              >
                View all
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {recentCourses.map((course, idx) => {
                const pct = Math.min(100, courseProgress[course._id]?.overallProgress || 0);
                const isExpired = course.status === 'expired';
                return (
                  <motion.div
                    key={course._id}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.06 }}
                    className="group bg-white rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-lg hover:shadow-slate-900/[0.05] overflow-hidden flex flex-col transition-all"
                  >
                    <div className="relative aspect-[16/9] bg-slate-100 overflow-hidden">
                      {course.thumbnail ? (
                        <img
                          src={course.thumbnail}
                          alt={course.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-indigo-500 to-slate-800 flex items-center justify-center">
                          <BookOpen className="w-10 h-10 text-white/85" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/50 via-transparent to-transparent" />
                      <span
                        className={`absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold shadow-sm ${
                          isExpired
                            ? 'bg-amber-500 text-white'
                            : 'bg-emerald-500 text-white'
                        }`}
                      >
                        {isExpired ? (
                          <>
                            <Clock className="w-3 h-3" />
                            Expired
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-3 h-3" />
                            Enrolled
                          </>
                        )}
                      </span>
                      <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-slate-950/60 backdrop-blur-sm text-white text-[11px] font-semibold tabular-nums">
                        {pct}%
                      </span>
                    </div>

                    <div className="p-4 sm:p-5 flex flex-col flex-1">
                      <h3 className="font-display text-base font-bold text-slate-900 line-clamp-1 group-hover:text-indigo-600 transition-colors">
                        {course.title}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1 flex items-center gap-3">
                        <span>{getChapterCount(course.subjects)} Chapters</span>
                        <span>&middot;</span>
                        <span>{getQuestionCount(course.subjects)} Questions</span>
                      </p>

                      {/* Progress Bar */}
                      <div className="mt-4">
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="text-slate-500 font-medium">Progress</span>
                          <span className="font-bold text-indigo-600 tabular-nums">{pct}%</span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-indigo-600 rounded-full transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-400">
                        <Calendar className="w-3 h-3" />
                        <span>
                          Enrolled {new Date(course.enrollmentDetails?.enrolledAt).toLocaleDateString()}
                        </span>
                      </div>

                      <div className="mt-auto pt-4">
                        {isExpired ? (
                          <div className="w-full min-h-[44px] rounded-xl bg-amber-50 border border-amber-200 text-amber-700 text-sm font-semibold flex items-center justify-center gap-2">
                            <Clock className="w-4 h-4" />
                            Course Expired
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => navigate(`/student/course/${course._id}`)}
                            className="w-full min-h-[44px] rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm transition"
                          >
                            <Play className="w-4 h-4 fill-white" />
                            Continue Learning
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </section>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 text-center">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3">
              <BookOpen className="w-6 h-6" />
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Start your first course
            </h2>
            <p className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">
              Browse available free and paid courses to begin reading notes and taking mock tests.
            </p>
            <Link
              to="/student/courses"
              className="mt-4 inline-flex items-center gap-2 min-h-[46px] px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition"
            >
              Browse All Courses
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}

        {/* Stats Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[
            {
              label: 'Available Courses',
              value: stats.totalCourses,
              icon: BookOpen,
              tone: 'bg-indigo-50 text-indigo-600',
            },
            {
              label: 'Enrolled Courses',
              value: stats.enrolledCourses,
              icon: Award,
              tone: 'bg-emerald-50 text-emerald-600',
            },
            {
              label: 'Tests Taken',
              value: analytics?.overview?.totalTestsTaken || 0,
              icon: Target,
              tone: 'bg-violet-50 text-violet-600',
            },
            {
              label: 'Average Score',
              value: `${analytics?.overview?.averageScore || 0}%`,
              icon: TrendingUp,
              tone: 'bg-amber-50 text-amber-600',
            },
          ].map((item) => (
            <div
              key={item.label}
              className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-sm flex items-center gap-3.5"
            >
              <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${item.tone}`}>
                <item.icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums leading-none">
                  {item.value}
                </p>
                <p className="text-[11px] sm:text-xs font-medium text-slate-500 mt-1 truncate">
                  {item.label}
                </p>
              </div>
            </div>
          ))}
        </section>

        {/* Quick Links */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <Link
            to="/student/courses"
            className="group bg-white rounded-2xl border border-slate-200/90 hover:border-indigo-200 p-5 shadow-sm hover:shadow-md flex items-center justify-between gap-4 transition-all"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-slate-900 text-white flex items-center justify-center flex-shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-base font-bold text-slate-900">Browse Courses</h3>
                <p className="text-xs sm:text-sm text-slate-500 truncate">
                  Find free &amp; premium exam courses
                </p>
              </div>
            </div>
            <ArrowRight className="w-5 h-5 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition flex-shrink-0" />
          </Link>

          <Link
            to="/student/analytics"
            className="group bg-white rounded-2xl border border-slate-200/90 hover:border-indigo-200 p-5 shadow-sm hover:shadow-md flex items-center justify-between gap-4 transition-all"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center flex-shrink-0">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Performance Analytics
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 truncate">
                  {analytics?.overview?.completedCourses || 0} completed &middot;{' '}
                  {Math.round((analytics?.overview?.totalTimeSpent || 0) / 60)}h studied
                </p>
              </div>
            </div>
            <ArrowRight className="w-5 h-5 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition flex-shrink-0" />
          </Link>
        </section>
      </div>
    </div>
  );
}

export default StudentDashboard;
