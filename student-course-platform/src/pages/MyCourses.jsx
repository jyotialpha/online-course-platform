import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Play,
  Search,
  Target,
  X,
} from 'lucide-react';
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

function MyCourses() {
  const navigate = useNavigate();
  const [courses, setCourses] = useState([]);
  const [filteredCourses, setFilteredCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('recent');
  const [courseProgress, setCourseProgress] = useState({});

  useEffect(() => {
    fetchMyCourses();
  }, []);

  const fetchMyCourses = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/protected/student/my-courses`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const data = await response.json();
        const visible = (data.data?.courses || []).filter(
          (c) =>
            c &&
            c._id &&
            c._id !== 'deleted' &&
            c._id !== 'error' &&
            c.isDeleted !== true &&
            c.status !== 'deleted' &&
            c.enrollmentDetails?.status !== 'deleted'
        );
        setCourses(visible);
        setFilteredCourses(visible);

        const progressResults = await Promise.all(
          visible.map(async (course) => {
            try {
              const p = await progressService.getCourseProgress(course._id);
              return { courseId: course._id, progress: p.data.progress };
            } catch {
              return { courseId: course._id, progress: { overallProgress: 0 } };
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
      console.error('Error fetching my courses:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let list = courses;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      list = list.filter(
        (c) =>
          c.title?.toLowerCase().includes(q) || c.description?.toLowerCase().includes(q)
      );
    }
    list = [...list].sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      return (
        new Date(b.enrollmentDetails?.enrolledAt || 0) -
        new Date(a.enrollmentDetails?.enrolledAt || 0)
      );
    });
    setFilteredCourses(list);
  }, [courses, searchTerm, sortBy]);

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-56px)] lg:min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
        <p className="text-sm font-medium text-slate-500">Loading your courses...</p>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-56px)] lg:min-h-screen bg-slate-50 text-slate-900 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              My Courses
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {courses.length} active {courses.length === 1 ? 'course' : 'courses'} enrolled
            </p>
          </div>
          <Link
            to="/student/courses"
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700 self-start sm:self-auto transition"
          >
            Browse more
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Search & Sort */}
        {courses.length > 0 && (
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search your enrolled courses..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full min-h-[46px] pl-10 pr-10 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 shadow-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort courses"
              className="min-h-[46px] px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-700 shadow-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500"
            >
              <option value="recent">Recently Enrolled</option>
              <option value="title">Alphabetical (A–Z)</option>
            </select>
          </div>
        )}

        {/* Courses Grid */}
        {filteredCourses.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {filteredCourses.map((course, idx) => {
              const isExpired = course.status === 'expired';
              const pct = Math.min(100, courseProgress[course._id]?.overallProgress || 0);
              return (
                <motion.article
                  key={course._id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(idx * 0.04, 0.25) }}
                  className="group bg-white rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-lg hover:shadow-slate-900/[0.05] overflow-hidden flex flex-col transition-all"
                >
                  <div className="relative aspect-[16/10] bg-slate-100 overflow-hidden">
                    {course.thumbnail ? (
                      <img
                        src={course.thumbnail}
                        alt={course.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-indigo-500 to-slate-800 flex items-center justify-center">
                        <BookOpen className="w-12 h-12 text-white/85" />
                      </div>
                    )}
                    <div className="absolute top-3 left-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold shadow-sm ${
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
                            {course.enrollmentDetails?.status === 'purchased' ? 'Owned' : 'Enrolled'}
                          </>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="p-4 sm:p-5 flex flex-col flex-1">
                    <div className="flex items-center gap-3 text-xs font-medium text-slate-500 mb-2">
                      <span className="inline-flex items-center gap-1">
                        <BookOpen className="w-3.5 h-3.5 text-indigo-500" />
                        {getChapterCount(course.subjects)} Chapters
                      </span>
                      <span className="w-1 h-1 rounded-full bg-slate-300" aria-hidden="true" />
                      <span className="inline-flex items-center gap-1">
                        <Target className="w-3.5 h-3.5 text-indigo-500" />
                        {getQuestionCount(course.subjects)} Qs
                      </span>
                    </div>

                    <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 line-clamp-2 group-hover:text-indigo-600 transition-colors">
                      {course.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 mt-1.5 line-clamp-2 leading-relaxed">
                      {course.description}
                    </p>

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

                    <div className="mt-3 mb-4 flex items-center gap-1.5 text-[11px] text-slate-400">
                      <Calendar className="w-3 h-3" />
                      <span>
                        Enrolled {new Date(course.enrollmentDetails?.enrolledAt).toLocaleDateString()}
                      </span>
                    </div>

                    <div className="mt-auto">
                      {isExpired ? (
                        <div className="w-full min-h-[46px] rounded-xl bg-amber-50 border border-amber-200 text-amber-700 text-sm font-semibold flex items-center justify-center gap-2">
                          <Clock className="w-4 h-4" />
                          Course Expired
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => navigate(`/student/course/${course._id}`)}
                          className="w-full min-h-[46px] rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm transition"
                        >
                          <Play className="w-4 h-4 fill-white" />
                          Continue Learning
                        </button>
                      )}
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 py-14 px-6 text-center">
            <BookOpen className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="font-display text-base font-bold text-slate-900">
              {searchTerm ? 'No matching courses found' : 'No enrolled courses yet'}
            </h3>
            <p className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">
              {searchTerm
                ? 'Try a different keyword.'
                : 'Enroll in a free or premium course to start learning.'}
            </p>
            {searchTerm ? (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="mt-4 min-h-[42px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition"
              >
                Clear Search
              </button>
            ) : (
              <Link
                to="/student/courses"
                className="mt-4 inline-flex items-center gap-2 min-h-[46px] px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition"
              >
                <BookOpen className="w-4 h-4" />
                Browse Courses
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default MyCourses;
