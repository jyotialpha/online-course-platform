import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Globe2,
  GraduationCap,
  LineChart,
  Phone,
  PlayCircle,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../config/api';

const PAGE_SIZE = 9;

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

const isCourseFree = (course) => course.isFree === true || course.price === 0;

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
};

/* ---------- Hero Course Showcase ---------- */
const HeroShowcase = ({ courses, isAuthenticated }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const slides = courses.slice(0, 5);

  useEffect(() => {
    if (slides.length <= 1) return;
    const id = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => clearInterval(id);
  }, [slides.length]);

  useEffect(() => {
    if (activeIndex >= slides.length) setActiveIndex(0);
  }, [slides.length, activeIndex]);

  const active = slides[activeIndex];

  if (!active) {
    return (
      <div className="relative rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5 overflow-hidden">
        <div className="aspect-[16/10] sm:aspect-[16/7] bg-gradient-to-br from-indigo-600 via-indigo-700 to-slate-900 p-6 sm:p-8 flex flex-col justify-between text-white">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              MockVed Learning Hub
            </span>
            <span className="text-xs font-medium text-indigo-200">Updated Daily</span>
          </div>
          <div>
            <p className="text-2xl font-display font-bold leading-tight mb-2">
              Exam-Ready Study Material &amp; Mock Tests
            </p>
            <p className="text-sm text-indigo-100/90 max-w-sm">
              Structured chapter PDFs, instant server-graded quizzes, and deep performance analytics in one clean workspace.
            </p>
          </div>
        </div>
        <div className="p-5 grid grid-cols-3 gap-4 bg-white border-t border-slate-100">
          {[
            { label: 'Courses', value: 'Structured' },
            { label: 'Tests', value: 'Timed' },
            { label: 'Results', value: 'Instant' },
          ].map((item) => (
            <div key={item.label}>
              <p className="text-xs text-slate-500">{item.label}</p>
              <p className="text-sm font-semibold text-slate-900 mt-0.5">{item.value}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const free = isCourseFree(active);
  const chapters = getChapterCount(active.subjects);
  const questions = getQuestionCount(active.subjects);

  return (
    <div className="relative">
      {/* Subtle decorative backdrop */}
      <div
        className="absolute -inset-4 bg-gradient-to-tr from-indigo-100 via-sky-50 to-emerald-50 rounded-[28px] -z-10 opacity-80"
        aria-hidden="true"
      />

      <div className="rounded-2xl border border-slate-200/90 bg-white shadow-xl shadow-slate-900/[0.06] overflow-hidden">
        <div className="relative aspect-[16/10] sm:aspect-[16/7] bg-slate-100 overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={active._id}
              initial={{ opacity: 0, scale: 1.02 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45 }}
              className="w-full h-full"
            >
              {active.thumbnail ? (
                <img
                  src={active.thumbnail}
                  alt={active.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-indigo-600 to-slate-900 flex items-center justify-center">
                  <BookOpen className="w-16 h-16 text-white/80" />
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-slate-950/10 to-transparent" />

          <div className="absolute top-4 left-4 flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full bg-white/95 text-slate-900 text-xs font-semibold shadow-sm">
              Featured
            </span>
            <span
              className={`px-2.5 py-1 rounded-full text-xs font-semibold shadow-sm ${
                free ? 'bg-emerald-500 text-white' : 'bg-indigo-600 text-white'
              }`}
            >
              {free ? 'Free' : `₹${active.price}`}
            </span>
          </div>

          {slides.length > 1 && (
            <div className="absolute bottom-4 right-4 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length)}
                aria-label="Previous featured course"
                className="w-8 h-8 rounded-full bg-white/90 hover:bg-white text-slate-800 flex items-center justify-center shadow transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveIndex((prev) => (prev + 1) % slides.length)}
                aria-label="Next featured course"
                className="w-8 h-8 rounded-full bg-white/90 hover:bg-white text-slate-800 flex items-center justify-center shadow transition"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        <div className="p-5 sm:p-6">
          <h3 className="font-display text-lg font-bold text-slate-900 line-clamp-1">
            {active.title}
          </h3>
          <p className="text-sm text-slate-600 mt-1 line-clamp-2 min-h-[2.5rem]">
            {active.description}
          </p>

          <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 sm:gap-4 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-indigo-500" />
                {chapters} Chapters
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-indigo-500" />
                {questions} Questions
              </span>
            </div>
            <Link
              to={isAuthenticated ? '/student/courses' : '/login'}
              className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:text-indigo-700 whitespace-nowrap py-1"
            >
              {isAuthenticated ? 'Explore' : 'Enroll'}
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {slides.length > 1 && (
            <div className="flex items-center gap-1.5 mt-4">
              {slides.map((slide, idx) => (
                <button
                  key={slide._id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`View featured course ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === activeIndex ? 'w-6 bg-indigo-600' : 'w-1.5 bg-slate-200 hover:bg-slate-300'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ---------- Course Card ---------- */
const CourseCard = ({ course, isAuthenticated }) => {
  const free = isCourseFree(course);
  const chapters = getChapterCount(course.subjects);
  const questions = getQuestionCount(course.subjects);

  return (
    <motion.article
      variants={fadeUp}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.15 }}
      className="group flex flex-col bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm hover:shadow-xl hover:shadow-slate-900/[0.06] hover:-translate-y-1 transition-all duration-300"
    >
      <div className="relative aspect-[16/10] bg-slate-100 overflow-hidden">
        {course.thumbnail ? (
          <img
            src={course.thumbnail}
            alt={course.title}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-indigo-500 to-slate-800 flex items-center justify-center">
            <BookOpen className="w-12 h-12 text-white/85" />
          </div>
        )}

        <div className="absolute top-3 right-3">
          <span
            className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold shadow-sm ${
              free
                ? 'bg-emerald-500 text-white'
                : 'bg-white/95 text-slate-900 backdrop-blur-sm'
            }`}
          >
            {free ? 'Free' : `₹${course.price}`}
          </span>
        </div>
      </div>

      <div className="flex flex-col flex-1 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium text-slate-500 mb-2">
          <span className="inline-flex items-center gap-1">
            <BookOpen className="w-3.5 h-3.5 text-indigo-500" />
            {chapters} {chapters === 1 ? 'Chapter' : 'Chapters'}
          </span>
          <span className="w-1 h-1 rounded-full bg-slate-300" aria-hidden="true" />
          <span className="inline-flex items-center gap-1">
            <Target className="w-3.5 h-3.5 text-indigo-500" />
            {questions} {questions === 1 ? 'Question' : 'Questions'}
          </span>
        </div>

        <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 leading-snug line-clamp-2 group-hover:text-indigo-600 transition-colors">
          {course.title}
        </h3>
        <p className="text-sm text-slate-600 mt-1.5 mb-4 sm:mb-5 line-clamp-2 leading-relaxed">
          {course.description}
        </p>

        <div className="mt-auto pt-4 flex items-center justify-between gap-3 border-t border-slate-100">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              {free ? 'Access' : 'Price'}
            </p>
            <p className="text-lg font-bold text-slate-900 tabular-nums">
              {free ? 'Free' : `₹${course.price}`}
            </p>
          </div>
          <Link
            to={isAuthenticated ? '/student/courses' : '/login'}
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl text-sm font-semibold text-white bg-slate-900 group-hover:bg-indigo-600 active:scale-[0.98] transition-all"
          >
            {isAuthenticated ? 'View Course' : free ? 'Start Free' : 'Enroll Now'}
            <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </motion.article>
  );
};

/* ---------- Skeleton Card ---------- */
const CourseSkeleton = () => (
  <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden animate-pulse">
    <div className="aspect-[16/10] bg-slate-200" />
    <div className="p-5 space-y-3">
      <div className="h-3 bg-slate-200 rounded w-1/2" />
      <div className="h-5 bg-slate-200 rounded w-4/5" />
      <div className="h-3.5 bg-slate-100 rounded w-full" />
      <div className="h-3.5 bg-slate-100 rounded w-2/3" />
      <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
        <div className="h-6 bg-slate-200 rounded w-16" />
        <div className="h-9 bg-slate-200 rounded-lg w-28" />
      </div>
    </div>
  </div>
);

/* ---------- Testimonial Avatar with fallback ---------- */
const Avatar = ({ src, name }) => {
  const [failed, setFailed] = useState(false);
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (failed || !src) {
    return (
      <div className="w-11 h-11 rounded-full bg-indigo-100 text-indigo-700 font-bold text-sm flex items-center justify-center flex-shrink-0">
        {initials}
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={name}
      onError={() => setFailed(true)}
      className="w-11 h-11 rounded-full object-cover ring-2 ring-slate-100 flex-shrink-0"
    />
  );
};

/* ---------- Main Homepage ---------- */
function Homepage() {
  const { user } = useAuth();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [filterType, setFilterType] = useState('all'); // all | free | paid
  const [error, setError] = useState('');

  useEffect(() => {
    fetchCoursesPage(1, true);
  }, []);

  const fetchCoursesPage = async (targetPage, replace = false) => {
    if (replace) {
      setLoading(true);
      setError('');
    } else {
      setLoadingMore(true);
    }

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/public/courses?page=${targetPage}&limit=${PAGE_SIZE}`
      );
      if (!response.ok) throw new Error('Unable to load courses right now.');
      const data = await response.json();
      const incoming = (data?.data?.courses || []).filter(
        (c) => c && c._id && c.isDeleted !== true && c.status !== 'deleted'
      );

      setCourses((prev) => {
        const nextList = replace
          ? incoming
          : [...prev, ...incoming.filter((c) => !new Set(prev.map((p) => p._id)).has(c._id))];
        const serverTotal = typeof data?.totalCourses === 'number' ? data.totalCourses : null;
        setHasMore(serverTotal !== null ? nextList.length < serverTotal : incoming.length === PAGE_SIZE);
        return nextList;
      });
      setPage(targetPage);
    } catch (err) {
      console.error('Error fetching courses:', err);
      if (replace) setError('Could not load courses. Please try again in a moment.');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  const filteredCourses = useMemo(() => {
    if (filterType === 'all') return courses;
    return courses.filter((course) => {
      const free = isCourseFree(course);
      return filterType === 'free' ? free : !free;
    });
  }, [courses, filterType]);

  const scrollToCourses = () => {
    const el = document.getElementById('courses');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const primaryCtaPath = user.isAuthenticated
    ? user.role === 'admin'
      ? '/admin/dashboard'
      : '/student/dashboard'
    : '/login';

  const stats = [
    { label: 'Active Learners', value: '50K+', icon: Users },
    { label: 'Mock Tests & Quizzes', value: '500+', icon: Target },
    { label: 'Student Satisfaction', value: '98%', icon: GraduationCap },
    { label: 'Study Access', value: '24/7', icon: Clock },
  ];

  const steps = [
    {
      step: '01',
      title: 'Pick your course',
      description: 'Browse free and paid courses organized cleanly by subject and chapter.',
      icon: Search,
    },
    {
      step: '02',
      title: 'Study & take mock tests',
      description: 'Read structured PDF notes and practice with timed, exam-pattern questions.',
      icon: PlayCircle,
    },
    {
      step: '03',
      title: 'Track & improve faster',
      description: 'Review instant explanations, score history, and accuracy across every topic.',
      icon: LineChart,
    },
  ];

  const features = [
    {
      icon: FileText,
      title: 'Structured Study Notes',
      description: 'Subject- and chapter-wise PDFs arranged in a clean, distraction-free reader.',
    },
    {
      icon: Target,
      title: 'Timed Mock Tests',
      description: 'Practice under real exam pressure with countdown timers and question navigation.',
    },
    {
      icon: ShieldCheck,
      title: 'Verified Instant Grading',
      description: 'Automatic server-side scoring with detailed answer keys and explanations after submission.',
    },
    {
      icon: LineChart,
      title: 'Performance Analytics',
      description: 'Monitor completion progress, average scores, and time spent per course.',
    },
    {
      icon: Globe2,
      title: 'English & Odia Ready',
      description: 'Built for regional and national exam preparation with full bilingual question support.',
    },
    {
      icon: Clock,
      title: 'Learn at Your Pace',
      description: 'Seamless experience across mobile, tablet, and desktop whenever you are ready to study.',
    },
  ];

  const testimonials = [
    {
      quote:
        'MockVed made my exam preparation structured and stress-free. Having chapter notes and timed mock tests in one place helped me track weak areas quickly.',
      name: 'Kalyani Sahu',
      role: 'B.Ed. Student',
      avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=120&h=120&fit=crop&crop=face',
      rating: 5,
    },
    {
      quote:
        'The mock test interface feels like a real exam, and reviewing the explanations right after finishing helped boost my confidence before finals.',
      name: 'Umasankar Nayak',
      role: 'Class 10 Student',
      avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=120&h=120&fit=crop&crop=face',
      rating: 5,
    },
    {
      quote:
        'Simple, fast, and easy to use on my phone. I could revise PDFs during travel and immediately test myself on the same chapter.',
      name: 'Priyadarshini Dash',
      role: 'Competitive Exam Aspirant',
      avatar: '',
      rating: 5,
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50/70 via-white to-sky-50/70 text-slate-900 overflow-x-hidden">
      {/* ==================== HERO ==================== */}
      <section className="relative overflow-hidden bg-gradient-to-br from-blue-100/80 via-sky-50/75 to-indigo-100/65">
        {/* Soft premium ambient blue glows */}
        <div
          className="pointer-events-none absolute -top-32 -left-24 w-96 h-96 rounded-full bg-blue-400/20 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute top-1/3 -right-24 w-96 h-96 rounded-full bg-sky-400/20 blur-3xl"
          aria-hidden="true"
        />
        {/* Subtle grid texture */}
        <div
          className="absolute inset-0 bg-[radial-gradient(#93c5fd_1px,transparent_1px)] [background-size:26px_26px] opacity-35 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]"
          aria-hidden="true"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-12 sm:pt-10 sm:pb-16 lg:pt-12 lg:pb-20">
          <div className="flex flex-col items-center gap-8 sm:gap-10 lg:gap-12">
            {/* Top Scrolling Course Card Showcase */}
            <motion.div
              className="w-full max-w-4xl mx-auto"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            >
              <HeroShowcase courses={courses} isAuthenticated={user.isAuthenticated} />
            </motion.div>

            {/* Hero Copy */}
            <motion.div
              className="w-full max-w-3xl mx-auto text-center space-y-5 sm:space-y-6"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5 flex-shrink-0" />
                Trusted online courses &amp; mock tests
              </div>

              <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight text-slate-900 leading-[1.12]">
                Prepare smarter for exams with{' '}
                <span className="text-indigo-600">MockVed</span>
              </h1>

              <p className="text-sm sm:text-lg text-slate-600 leading-relaxed max-w-2xl mx-auto">
                Access curated courses, chapter-wise study PDFs, and timed mock tests with instant explanations and progress analytics — all in one focused platform.
              </p>

              {/* CTA Buttons */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
                <Link
                  to={primaryCtaPath}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-7 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white text-sm font-semibold shadow-lg shadow-indigo-600/20 transition-all"
                >
                  {user.isAuthenticated ? 'Go to Dashboard' : 'Start Learning Free'}
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <button
                  type="button"
                  onClick={scrollToCourses}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-7 py-3 rounded-xl bg-white hover:bg-slate-50 active:scale-[0.98] text-slate-700 border border-slate-300 text-sm font-semibold transition-all"
                >
                  Browse Courses
                </button>
              </div>

              {/* Quick Trust Bullets */}
              <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 pt-1 text-xs font-medium text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                  Free &amp; paid courses
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                  Instant test scoring
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                  Secure PDF reader
                </span>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ==================== STATS STRIP ==================== */}
      <section className="border-y border-blue-100/90 bg-white/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-8">
            {stats.map((stat) => (
              <div key={stat.label} className="flex items-center gap-3">
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-indigo-600 shadow-sm flex-shrink-0">
                  <stat.icon className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-xl sm:text-3xl font-extrabold text-slate-900 tabular-nums leading-none">
                    {stat.value}
                  </p>
                  <p className="text-[11px] sm:text-sm text-slate-500 mt-1 truncate">{stat.label}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== COURSES CATALOG ==================== */}
      <section id="courses" className="py-12 sm:py-16 lg:py-24 scroll-mt-16 bg-gradient-to-b from-white via-blue-50/40 to-sky-50/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-7 sm:mb-10">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600 mb-1.5">
                Course Catalog
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                Explore Our Courses
              </h2>
              <p className="text-sm sm:text-base text-slate-600 mt-1.5 max-w-xl">
                Choose a course tailored to your exam goal, complete with structured chapters and practice tests.
              </p>
            </div>

            {/* Filter Pills - full-width equal tabs on mobile */}
            <div className="grid grid-cols-3 md:inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200/80 w-full md:w-auto">
              {[
                { id: 'all', label: 'All' },
                { id: 'free', label: 'Free' },
                { id: 'paid', label: 'Paid' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterType(tab.id)}
                  className={`min-h-[40px] px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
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

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700 flex items-center justify-between gap-4">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => fetchCoursesPage(1, true)}
                className="font-semibold underline underline-offset-2"
              >
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
              {Array.from({ length: 6 }).map((_, i) => (
                <CourseSkeleton key={i} />
              ))}
            </div>
          ) : filteredCourses.length > 0 ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
                {filteredCourses.map((course) => (
                  <CourseCard
                    key={course._id}
                    course={course}
                    isAuthenticated={user.isAuthenticated}
                  />
                ))}
              </div>

              {hasMore && filterType === 'all' && (
                <div className="mt-12 text-center">
                  <button
                    type="button"
                    onClick={() => fetchCoursesPage(page + 1, false)}
                    disabled={loadingMore}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-800 shadow-sm disabled:opacity-60 transition"
                  >
                    {loadingMore ? 'Loading more courses...' : 'Load More Courses'}
                    {!loadingMore && <ArrowRight className="w-4 h-4" />}
                  </button>
                </div>
              )}
            </>
          ) : !error ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 py-16 px-6 text-center">
              <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 flex items-center justify-center mx-auto mb-4 text-slate-400">
                <BookOpen className="w-6 h-6" />
              </div>
              <h3 className="font-display text-lg font-bold text-slate-900">
                {courses.length === 0 ? 'Courses coming soon' : 'No matching courses found'}
              </h3>
              <p className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">
                {courses.length === 0
                  ? 'New study courses and mock test series are being added regularly.'
                  : 'Try switching the price filter to view more courses.'}
              </p>
              {filterType !== 'all' && (
                <button
                  type="button"
                  onClick={() => setFilterType('all')}
                  className="mt-5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition"
                >
                  Show all courses
                </button>
              )}
            </div>
          ) : null}
        </div>
      </section>

      {/* ==================== HOW IT WORKS ==================== */}
      <section className="py-12 sm:py-16 lg:py-24 bg-gradient-to-br from-blue-50 via-indigo-50/60 to-sky-50 border-y border-blue-100/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-14">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600 mb-1.5">
              How It Works
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
              Three simple steps to exam readiness
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 lg:gap-8">
            {steps.map((item) => (
              <motion.div
                key={item.step}
                variants={fadeUp}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.2 }}
                className="relative bg-white rounded-2xl border border-slate-200 p-5 sm:p-7 shadow-sm"
              >
                <div className="flex items-center justify-between mb-4 sm:mb-5">
                  <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <item.icon className="w-5 h-5" />
                  </div>
                  <span className="font-display text-2xl font-extrabold text-slate-200 tabular-nums">
                    {item.step}
                  </span>
                </div>
                <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 mb-1.5">
                  {item.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== FEATURES ==================== */}
      <section className="py-12 sm:py-16 lg:py-24 bg-gradient-to-b from-white via-slate-50/60 to-blue-50/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-8 sm:mb-14">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600 mb-1.5">
              Why MockVed
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
              Everything you need to study with focus
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-2 leading-relaxed">
              Designed around clarity and speed so you spend your time mastering concepts, not wrestling with clunky tools.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {features.map((feature) => (
              <motion.div
                key={feature.title}
                variants={fadeUp}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.2 }}
                className="p-5 sm:p-6 rounded-2xl border border-slate-200/90 bg-white hover:border-indigo-200 hover:shadow-md transition-all"
              >
                <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center mb-3.5">
                  <feature.icon className="w-5 h-5" />
                </div>
                <h3 className="font-display text-base font-bold text-slate-900 mb-1">
                  {feature.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">{feature.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== TESTIMONIALS ==================== */}
      <section className="py-12 sm:py-16 lg:py-24 bg-gradient-to-br from-sky-50/90 via-blue-50/60 to-indigo-50/70 border-t border-blue-100/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-14">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600 mb-1.5">
              Student Stories
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
              Loved by focused learners
            </h2>
            <p className="text-xs text-slate-400 mt-2 md:hidden">Swipe to read more</p>
          </div>

          <div className="flex md:grid md:grid-cols-3 gap-4 sm:gap-6 lg:gap-8 overflow-x-auto md:overflow-visible snap-x snap-mandatory no-scrollbar -mx-4 px-4 md:mx-0 md:px-0 pb-2 md:pb-0">
            {testimonials.map((t) => (
              <motion.blockquote
                key={t.name}
                variants={fadeUp}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.2 }}
                className="flex flex-col flex-shrink-0 w-[85vw] sm:w-[360px] md:w-auto snap-center bg-white rounded-2xl border border-slate-200 p-5 sm:p-7 shadow-sm"
              >
                <div className="flex items-center gap-0.5 mb-3.5" aria-label={`${t.rating} out of 5 stars`}>
                  {Array.from({ length: t.rating }).map((_, i) => (
                    <Star key={i} className="w-4 h-4 text-amber-400 fill-amber-400" />
                  ))}
                </div>
                <p className="text-sm text-slate-700 leading-relaxed flex-1">
                  &ldquo;{t.quote}&rdquo;
                </p>
                <footer className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-3">
                  <Avatar src={t.avatar} name={t.name} />
                  <div>
                    <div className="text-sm font-bold text-slate-900">{t.name}</div>
                    <div className="text-xs text-slate-500">{t.role}</div>
                  </div>
                </footer>
              </motion.blockquote>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== FINAL CTA ==================== */}
      <section className="py-12 sm:py-16 lg:py-24 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-blue-50/50 via-white to-sky-100/60">
        <div className="max-w-7xl mx-auto">
          <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-blue-950 via-blue-900 to-indigo-900 px-5 py-10 sm:px-12 sm:py-20 text-center shadow-2xl shadow-blue-950/20">
            <div
              className="absolute inset-0 bg-[radial-gradient(circle_at_25%_0%,rgba(59,130,246,0.45),transparent_55%),radial-gradient(circle_at_85%_100%,rgba(14,165,233,0.3),transparent_55%)]"
              aria-hidden="true"
            />
            <div className="relative max-w-2xl mx-auto space-y-5 sm:space-y-6">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-indigo-200 text-xs font-semibold">
                Start in under 2 minutes
              </span>
              <h2 className="font-display text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white">
                Ready to level up your exam preparation?
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                Join thousands of students already learning with structured notes, timed mock tests, and actionable progress tracking on MockVed.
              </p>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
                <Link
                  to={primaryCtaPath}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-7 py-3.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 active:scale-[0.98] text-white text-sm font-semibold shadow-lg shadow-indigo-900/40 transition"
                >
                  {user.isAuthenticated ? 'Open Dashboard' : 'Get Started for Free'}
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <button
                  type="button"
                  onClick={scrollToCourses}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-7 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 active:scale-[0.98] border border-white/15 text-white text-sm font-semibold transition"
                >
                  Explore Courses
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== FLOATING CALL (LEFT) & WHATSAPP (RIGHT) BUTTONS ==================== */}
      <a
        href="tel:+919668118897"
        aria-label="Call 9668118897"
        title="Call 9668118897"
        className="fixed bottom-4 left-4 sm:bottom-6 sm:left-6 z-40 inline-flex items-center justify-center gap-2 h-12 w-12 sm:h-13 sm:w-auto sm:px-5 rounded-full bg-blue-600 hover:bg-blue-700 active:scale-95 text-white shadow-lg shadow-blue-900/30 ring-2 ring-white/90 transition-all"
      >
        <Phone className="w-5 h-5 flex-shrink-0" />
        <span className="hidden sm:inline text-sm font-bold tracking-wide">Call Us</span>
      </a>

      <a
        href="https://wa.me/919668118897?text=Hello%2C%20I%20have%20a%20question%20about%20courses%20and%20mock%20tests."
        target="_blank"
        rel="noopener noreferrer"
        aria-label="WhatsApp 9668118897"
        title="Message on WhatsApp (9668118897)"
        className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 inline-flex items-center justify-center gap-2 h-12 w-12 sm:h-13 sm:w-auto sm:px-5 rounded-full bg-[#25D366] hover:bg-[#1ebe5a] active:scale-95 text-white shadow-lg shadow-emerald-900/30 ring-2 ring-white/90 transition-all"
      >
        <svg
          viewBox="0 0 24 24"
          className="w-5 h-5 sm:w-[22px] sm:h-[22px] fill-current flex-shrink-0"
          aria-hidden="true"
        >
          <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.59 5.95L0 24l6.33-1.66a11.88 11.88 0 0 0 5.73 1.46h.01c6.56 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.42zM12.07 21.8h-.01a9.86 9.86 0 0 1-5.03-1.38l-.36-.21-3.75.98 1-3.66-.24-.38a9.85 9.85 0 0 1-1.51-5.25c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 7 2.9a9.82 9.82 0 0 1 2.9 7c0 5.45-4.44 9.89-9.9 9.89zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.08-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.42.25-.7.25-1.29.17-1.42-.07-.12-.27-.2-.57-.35z" />
        </svg>
        <span className="hidden sm:inline text-sm font-bold tracking-wide">WhatsApp</span>
      </a>
    </div>
  );
}

export default Homepage;
