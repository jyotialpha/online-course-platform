import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  Clock,
  Target,
} from 'lucide-react';
import progressService from '../../services/progressService';

function PerformanceAnalytics() {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState('all');

  useEffect(() => {
    fetchAnalytics('all');
  }, []);

  const fetchAnalytics = async (range = timeRange) => {
    try {
      const data = await progressService.getAnalytics(range);
      setAnalytics(data.data);
    } catch (error) {
      console.error('Error fetching analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-56px)] lg:min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
        <p className="text-sm font-medium text-slate-500">Loading your analytics...</p>
      </div>
    );
  }

  const { overview, coursePerformance } = analytics || {};
  const visibleCoursePerformance = (coursePerformance || []).filter(
    (course) => course && course.courseId !== 'deleted' && course.courseStatus !== 'deleted'
  );

  const statCards = [
    {
      label: 'Active Courses',
      value: overview?.totalCourses || 0,
      hint: 'Enrolled courses',
      icon: BookOpen,
      tone: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Tests Taken',
      value: overview?.totalTestsTaken || 0,
      hint: 'Finished quizzes',
      icon: Award,
      tone: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Average Score',
      value: `${overview?.averageScore || 0}%`,
      hint: 'Across attempts',
      icon: Target,
      tone: 'bg-violet-50 text-violet-600',
    },
    {
      label: 'Study Time',
      value: `${Math.round((overview?.totalTimeSpent || 0) / 60)}h`,
      hint: 'Total logged',
      icon: Clock,
      tone: 'bg-amber-50 text-amber-600',
    },
  ];

  const performanceLabel =
    (overview?.averageScore || 0) >= 80
      ? 'Excellent'
      : (overview?.averageScore || 0) >= 60
      ? 'Good'
      : 'Improving';

  return (
    <div className="min-h-[calc(100vh-56px)] lg:min-h-screen bg-slate-50 text-slate-900 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Performance Analytics
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Track your scores, progress, and study time.
            </p>
          </div>

          <div className="grid grid-cols-3 sm:inline-flex p-1 rounded-xl bg-slate-200/70 w-full sm:w-auto">
            {[
              { id: 'week', mobile: 'Week', desktop: 'This Week' },
              { id: 'month', mobile: 'Month', desktop: 'This Month' },
              { id: 'all', mobile: 'All', desktop: 'All Time' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setTimeRange(tab.id);
                  fetchAnalytics(tab.id);
                }}
                className={`min-h-[40px] px-3 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition whitespace-nowrap ${
                  timeRange === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span className="sm:hidden">{tab.mobile}</span>
                <span className="hidden sm:inline">{tab.desktop}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Overview Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {statCards.map((card, idx) => (
            <motion.div
              key={card.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 sm:p-5"
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${card.tone}`}>
                <card.icon className="w-5 h-5" />
              </div>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums leading-none">
                {card.value}
              </p>
              <p className="text-xs sm:text-sm font-semibold text-slate-700 mt-1.5">{card.label}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">{card.hint}</p>
            </motion.div>
          ))}
        </div>

        {/* Course Performance */}
        <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 sm:p-6">
          <div className="flex items-center gap-2.5 mb-5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <BarChart3 className="w-4 h-4" />
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900">Course Performance</h2>
          </div>

          {visibleCoursePerformance.length > 0 ? (
            <div className="space-y-3 sm:space-y-4">
              {visibleCoursePerformance.map((course) => {
                const isExpired = course.courseStatus === 'expired';
                return (
                  <div
                    key={course.courseId}
                    className={`rounded-xl p-4 border ${
                      isExpired
                        ? 'bg-amber-50/60 border-amber-200'
                        : 'bg-slate-50/70 border-slate-200/80'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 break-words">
                            {course.courseName}
                          </h3>
                          {isExpired && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[11px] font-semibold">
                              <AlertTriangle className="w-3 h-3" />
                              Expired
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {course.testsCompleted} tests &middot; {Math.round(course.timeSpent / 60)}h studied
                        </p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="font-display text-lg sm:text-xl font-extrabold text-indigo-600 tabular-nums">
                          {course.averageScore}%
                        </p>
                        <p className="text-[11px] text-slate-400">Avg score</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      <div className="col-span-2 sm:col-span-1 bg-white rounded-lg border border-slate-200/70 p-3">
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="text-slate-500 font-medium">Progress</span>
                          <span className="font-bold text-slate-900 tabular-nums">
                            {course.progress}%
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-indigo-600 rounded-full transition-all duration-500"
                            style={{ width: `${course.progress}%` }}
                          />
                        </div>
                      </div>
                      <div className="bg-white rounded-lg border border-slate-200/70 p-3 text-center">
                        <p className="font-display text-lg font-extrabold text-emerald-600 tabular-nums">
                          {course.testsCompleted}
                        </p>
                        <p className="text-[11px] text-slate-500">Tests</p>
                      </div>
                      <div className="bg-white rounded-lg border border-slate-200/70 p-3 text-center">
                        <p className="font-display text-lg font-extrabold text-amber-600 tabular-nums">
                          {Math.round(course.timeSpent / 60)}h
                        </p>
                        <p className="text-[11px] text-slate-500">Study Time</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-12 text-center">
              <BarChart3 className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <p className="text-sm font-semibold text-slate-700">No performance data yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Take a chapter mock test to see your stats here.
              </p>
            </div>
          )}
        </section>

        {/* Recent Activity */}
        <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 sm:p-6">
          <div className="flex items-center gap-2.5 mb-4">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900">Summary</h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-4 text-center">
              <p className="font-display text-2xl font-extrabold text-indigo-600 tabular-nums">
                {overview?.recentTests || 0}
              </p>
              <p className="text-xs text-slate-500 mt-1">Tests (Last 7 days)</p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-4 text-center">
              <p className="font-display text-2xl font-extrabold text-violet-600 tabular-nums">
                {overview?.completedCourses || 0}
              </p>
              <p className="text-xs text-slate-500 mt-1">Courses Completed</p>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded-xl bg-emerald-50 border border-emerald-100 p-4 text-center">
              <p className="font-display text-2xl font-extrabold text-emerald-700">
                {performanceLabel}
              </p>
              <p className="text-xs text-emerald-700/80 mt-1">Performance Level</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default PerformanceAnalytics;
