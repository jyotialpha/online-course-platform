import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  LineChart,
  ShieldCheck,
  Target,
  User,
  Shield,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import GoogleLoginButton from '../components/auth/GoogleLoginButton';
import AdminLoginForm from '../components/auth/AdminLoginForm';

function Login() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('student');

  useEffect(() => {
    if (user.isAuthenticated) {
      const dashboardPath = user.role === 'admin' ? '/admin/dashboard' : '/student/dashboard';
      navigate(dashboardPath, { replace: true });
    }
  }, [user, navigate]);

  const highlights = [
    {
      icon: BookOpen,
      title: 'Structured study PDFs',
      description: 'Chapter-wise notes organized neatly in a distraction-free reader.',
    },
    {
      icon: Target,
      title: 'Exam-grade mock tests',
      description: 'Timed quizzes with instant server-verified scoring and explanations.',
    },
    {
      icon: LineChart,
      title: 'Actionable analytics',
      description: 'Track chapter progress, accuracy, and test history over time.',
    },
  ];

  return (
    <div className="min-h-[calc(100vh-72px)] bg-gradient-to-br from-blue-50 via-sky-50/80 to-indigo-100/70 flex flex-col lg:grid lg:grid-cols-12">
      {/* Left Brand Panel (Desktop) */}
      <aside className="hidden lg:flex lg:col-span-5 relative overflow-hidden bg-gradient-to-br from-blue-950 via-blue-900 to-indigo-900 text-white p-12 flex-col justify-between">
        <div
          className="absolute inset-0 bg-[radial-gradient(circle_at_18%_20%,rgba(59,130,246,0.45),transparent_55%),radial-gradient(circle_at_85%_82%,rgba(14,165,233,0.35),transparent_50%)]"
          aria-hidden="true"
        />

        <div className="relative z-10">
          <div className="space-y-5 max-w-md">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-sky-100 text-xs font-semibold">
              <GraduationCap className="w-3.5 h-3.5" />
              Student &amp; Admin Portal
            </span>

            <h1 className="font-display text-4xl font-extrabold tracking-tight leading-[1.15]">
              Your focused workspace for exam success.
            </h1>

            <p className="text-blue-100/90 text-sm leading-relaxed">
              Sign in to pick up right where you left off with your enrolled courses, saved notes, and mock test results.
            </p>
          </div>

          <ul className="mt-10 space-y-5 max-w-md">
            {highlights.map((item) => (
              <li key={item.title} className="flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center text-sky-200 flex-shrink-0 mt-0.5">
                  <item.icon className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">{item.title}</p>
                  <p className="text-xs text-blue-100/80 leading-relaxed mt-0.5">
                    {item.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 pt-8 border-t border-white/15 flex items-center gap-2 text-xs text-blue-100/80">
          <ShieldCheck className="w-4 h-4 text-sky-300 flex-shrink-0" />
          <span>Protected by encrypted sessions and verified Google Sign-In.</span>
        </div>
      </aside>

      {/* Right Auth Container */}
      <main className="relative overflow-hidden flex-1 lg:col-span-7 flex flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-12 bg-gradient-to-b from-blue-100/60 via-sky-50/70 to-white lg:bg-none">
        {/* Subtle decorative blue shapes */}
        <div
          className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-blue-400/20 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-sky-400/20 blur-3xl"
          aria-hidden="true"
        />

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 w-full max-w-md"
        >
          {/* Mobile Back Link */}
          <div className="flex items-center justify-end mb-4 lg:hidden">
            <Link
              to="/"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 py-1.5 px-3 rounded-full bg-white/80 border border-blue-200/80 shadow-sm hover:bg-white transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Home
            </Link>
          </div>

          {/* Card */}
          <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-blue-200/80 border-t-4 border-t-blue-600 shadow-xl shadow-blue-900/10 p-6 sm:p-8">
            {user.isAuthenticated ? (
              <div className="py-10 text-center space-y-3">
                <div className="w-10 h-10 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
                <h2 className="font-display text-lg font-bold text-slate-900">Signing you in...</h2>
                <p className="text-sm text-slate-500">Redirecting to your dashboard.</p>
              </div>
            ) : (
              <>
                <div className="mb-6">
                  <span className="inline-flex lg:hidden items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-100 text-blue-700 text-[11px] font-semibold mb-3">
                    <GraduationCap className="w-3.5 h-3.5" />
                    Student &amp; Admin Portal
                  </span>
                  <h2 className="font-display text-2xl sm:text-[1.75rem] font-extrabold tracking-tight text-blue-950">
                    {activeTab === 'student' ? 'Welcome back' : 'Admin sign in'}
                  </h2>
                  <p className="text-sm text-slate-600 mt-1.5">
                    {activeTab === 'student'
                      ? 'Continue with your Google account to access your courses and mock tests.'
                      : 'Sign in with your administrator credentials.'}
                  </p>
                </div>

                {/* Role Tabs */}
                <div
                  role="tablist"
                  aria-label="Account type"
                  className="grid grid-cols-2 p-1 rounded-xl bg-blue-50/90 border border-blue-100 mb-6"
                >
                  {[
                    { id: 'student', label: 'Student', icon: User },
                    { id: 'admin', label: 'Admin', icon: Shield },
                  ].map(({ id, label, icon: Icon }) => {
                    const selected = activeTab === id;
                    return (
                      <button
                        key={id}
                        role="tab"
                        type="button"
                        aria-selected={selected}
                        onClick={() => setActiveTab(id)}
                        className={`relative min-h-[42px] px-4 py-2 rounded-lg text-sm font-semibold transition-colors flex items-center justify-center gap-2 ${
                          selected ? 'text-blue-900' : 'text-blue-700/70 hover:text-blue-900'
                        }`}
                      >
                        {selected && (
                          <motion.span
                            layoutId="loginRoleTab"
                            transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                            className="absolute inset-0 bg-white rounded-lg shadow-sm border border-blue-200/80"
                          />
                        )}
                        <Icon className={`w-4 h-4 relative z-10 ${selected ? 'text-blue-600' : ''}`} />
                        <span className="relative z-10">{label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Active Panel */}
                <AnimatePresence mode="wait">
                  {activeTab === 'student' ? (
                    <motion.div
                      key="student"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.2 }}
                      className="space-y-5"
                    >
                      <GoogleLoginButton />

                      <div className="pt-4 border-t border-blue-100/80 space-y-2.5">
                        {[
                          'One-click access with no password to remember',
                          'Syncs your enrolled courses & test scores automatically',
                          'Free to get started in seconds',
                        ].map((point) => (
                          <div key={point} className="flex items-start gap-2 text-xs text-slate-600">
                            <CheckCircle2 className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                            <span>{point}</span>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="admin"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.2 }}
                    >
                      <AdminLoginForm />
                    </motion.div>
                  )}
                </AnimatePresence>
              </>
            )}
          </div>

          {/* Card Footer Links */}
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600 px-1">
            <Link
              to="/"
              className="hidden lg:inline-flex items-center gap-1.5 font-semibold text-blue-700 hover:text-blue-800 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to homepage
            </Link>
            <p className="text-center sm:text-right">
              By signing in, you agree to our{' '}
              <Link to="/terms-conditions" className="font-semibold text-blue-700 hover:text-blue-800 underline underline-offset-2">
                Terms
              </Link>{' '}
              &amp;{' '}
              <Link to="/privacy" className="font-semibold text-blue-700 hover:text-blue-800 underline underline-offset-2">
                Privacy Policy
              </Link>
              .
            </p>
          </div>

          {/* Security Pill */}
          <div className="mt-5 flex justify-center lg:hidden">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/90 border border-blue-200/80 shadow-sm text-[11px] font-medium text-blue-800">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
              Secure &amp; encrypted sign-in
            </div>
          </div>
        </motion.div>
      </main>
    </div>
  );
}

export default Login;
