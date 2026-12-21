import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { BookOpen, CheckCircle2, Play, Search, Star, Target, X } from 'lucide-react';
import { API_BASE_URL } from '../config/api';
import Swal from 'sweetalert2';
import PaymentModal from '../components/student/PaymentModal';

const getChapterCount = (subjects) =>
  subjects?.reduce((total, subject) => total + (subject.chapters?.length || 0), 0) || 0;

const getQuestionCount = (subjects) =>
  subjects?.reduce(
    (total, subject) =>
      total +
      (subject.chapters?.reduce(
        (chapterTotal, chapter) =>
          chapterTotal + (chapter.questionCount ?? chapter.questions?.length ?? 0),
        0
      ) || 0),
    0
  ) || 0;

function StudentCourses() {
  const navigate = useNavigate();
  const [courses, setCourses] = useState([]);
  const [filteredCourses, setFilteredCourses] = useState([]);
  const [enrolledIds, setEnrolledIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all'); // all, free, paid
  const [paymentModal, setPaymentModal] = useState({ isOpen: false, course: null });

  useEffect(() => {
    fetchCourses();
  }, []);

  const fetchCourses = async () => {
    try {
      const token = localStorage.getItem('token');
      const [coursesRes, enrolledRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/public/courses?limit=50`),
        token
          ? fetch(`${API_BASE_URL}/api/protected/student/my-courses`, {
              headers: { Authorization: `Bearer ${token}` },
            })
          : Promise.resolve(null),
      ]);

      if (coursesRes.ok) {
        const data = await coursesRes.json();
        const visible = (data.data?.courses || []).filter(
          (c) => c && c._id && c.isDeleted !== true && c.status !== 'deleted'
        );
        setCourses(visible);
        setFilteredCourses(visible);
      }

      if (enrolledRes && enrolledRes.ok) {
        const enrolledData = await enrolledRes.json();
        const ids = new Set(
          (enrolledData.data?.courses || [])
            .filter(
              (c) =>
                c &&
                c._id &&
                c._id !== 'deleted' &&
                c._id !== 'error' &&
                c.isDeleted !== true &&
                c.status !== 'deleted'
            )
            .map((c) => c._id.toString())
        );
        setEnrolledIds(ids);
      }
    } catch (error) {
      console.error('Error fetching courses:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let filtered = courses;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (c) =>
          c.title?.toLowerCase().includes(q) || c.description?.toLowerCase().includes(q)
      );
    }
    if (filterType === 'free') {
      filtered = filtered.filter((c) => c.isFree === true || c.price === 0);
    } else if (filterType === 'paid') {
      filtered = filtered.filter((c) => c.isFree !== true && c.price > 0);
    }
    setFilteredCourses(filtered);
  }, [courses, searchTerm, filterType]);

  const handleEnroll = async (courseId) => {
    if (enrolledIds.has(courseId.toString())) {
      navigate(`/student/course/${courseId}`);
      return;
    }

    const course = courses.find((c) => c._id === courseId);
    if (!course) return;

    if (!course.isFree && course.price > 0) {
      setPaymentModal({ isOpen: true, course });
      return;
    }

    setEnrolling(courseId);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/protected/student/enroll/${courseId}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();

      if (response.ok) {
        setEnrolledIds((prev) => new Set([...prev, courseId.toString()]));
        Swal.fire({
          title: 'Enrolled!',
          text: 'You are now enrolled in this course.',
          icon: 'success',
          confirmButtonText: 'Start Learning',
          confirmButtonColor: '#4f46e5',
        }).then((result) => {
          if (result.isConfirmed) {
            navigate(`/student/course/${courseId}`);
          }
        });
      } else if (data.message && data.message.toLowerCase().includes('already enrolled')) {
        setEnrolledIds((prev) => new Set([...prev, courseId.toString()]));
      } else {
        Swal.fire({
          title: 'Enrollment Failed',
          text: data.message || 'Unable to enroll in course',
          icon: 'error',
          confirmButtonText: 'OK',
          confirmButtonColor: '#ef4444',
        });
      }
    } catch {
      Swal.fire({
        title: 'Error',
        text: 'Enrollment failed. Please try again.',
        icon: 'error',
        confirmButtonText: 'OK',
        confirmButtonColor: '#ef4444',
      });
    } finally {
      setEnrolling(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-56px)] lg:min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
        <p className="text-sm font-medium text-slate-500">Loading courses...</p>
      </div>
    );
  }

  const freeCount = courses.filter((c) => c.isFree === true || c.price === 0).length;
  const paidCount = courses.length - freeCount;

  return (
    <div className="min-h-[calc(100vh-56px)] lg:min-h-screen bg-slate-50 text-slate-900 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              All Courses
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {courses.length} courses available &middot; {freeCount} free &middot; {paidCount} premium
            </p>
          </div>

          <div className="grid grid-cols-3 sm:inline-flex p-1 rounded-xl bg-slate-200/70 w-full sm:w-auto">
            {[
              { id: 'all', label: 'All' },
              { id: 'free', label: 'Free' },
              { id: 'paid', label: 'Paid' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterType(tab.id)}
                className={`min-h-[40px] px-4 py-1.5 rounded-lg text-sm font-semibold transition ${
                  filterType === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative max-w-xl">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search courses..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full min-h-[46px] pl-10 pr-10 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 shadow-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Course Grid */}
        {filteredCourses.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {filteredCourses.map((course, idx) => {
              const isEnrolled = enrolledIds.has(course._id?.toString());
              const isFree = course.isFree === true || course.price === 0;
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
                      {isEnrolled ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-600 text-white text-xs font-semibold shadow-sm">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Enrolled
                        </span>
                      ) : isFree ? (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-emerald-500 text-white text-xs font-semibold shadow-sm">
                          Free
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 text-slate-900 text-xs font-semibold shadow-sm">
                          <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                          ₹{course.price}
                        </span>
                      )}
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

                    <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 leading-snug line-clamp-2 group-hover:text-indigo-600 transition-colors">
                      {course.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 mt-1.5 mb-5 line-clamp-2 leading-relaxed">
                      {course.description}
                    </p>

                    <div className="mt-auto pt-4 border-t border-slate-100">
                      {isEnrolled ? (
                        <button
                          type="button"
                          onClick={() => navigate(`/student/course/${course._id}`)}
                          className="w-full min-h-[46px] rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white text-sm font-semibold flex items-center justify-center gap-2 transition"
                        >
                          <Play className="w-4 h-4 fill-white" />
                          Continue Learning
                        </button>
                      ) : (
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                              {isFree ? 'Access' : 'One-time'}
                            </p>
                            <p className="text-lg font-bold text-slate-900 tabular-nums">
                              {isFree ? 'Free' : `₹${course.price}`}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleEnroll(course._id)}
                            disabled={enrolling === course._id}
                            className={`min-h-[46px] px-5 rounded-xl text-sm font-semibold text-white whitespace-nowrap transition disabled:opacity-60 ${
                              isFree
                                ? 'bg-emerald-600 hover:bg-emerald-700'
                                : 'bg-slate-900 hover:bg-indigo-600'
                            }`}
                          >
                            {enrolling === course._id
                              ? 'Enrolling...'
                              : isFree
                              ? 'Enroll Free'
                              : 'Buy Now'}
                          </button>
                        </div>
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
              {courses.length === 0 ? 'No courses available yet' : 'No matching courses'}
            </h3>
            <p className="text-sm text-slate-500 mt-1">
              {courses.length === 0
                ? 'New courses will appear here soon.'
                : 'Try clearing your search or switching the filter.'}
            </p>
            {(searchTerm || filterType !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setFilterType('all');
                }}
                className="mt-4 min-h-[42px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition"
              >
                Clear Filters
              </button>
            )}
          </div>
        )}
      </div>

      <PaymentModal
        isOpen={paymentModal.isOpen}
        onClose={() => setPaymentModal({ isOpen: false, course: null })}
        course={paymentModal.course}
        onSuccess={() => {
          const paidCourseId = paymentModal.course?._id;
          if (paidCourseId) {
            setEnrolledIds((prev) => {
              const next = new Set(prev);
              next.add(paidCourseId);
              return next;
            });
          } else {
            fetchCourses();
          }
          setPaymentModal({ isOpen: false, course: null });
        }}
      />
    </div>
  );
}

export default StudentCourses;
