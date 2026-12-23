import { useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useSidebar } from '../../context/SidebarContext';
import {
  LayoutDashboard,
  BookOpen,
  FileText,
  FileQuestion,
  LogOut,
  PlusCircle,
  FileUp,
  BarChart3,
  Users,
  DollarSign,
  Receipt,
  User,
  Menu,
  X,
} from 'lucide-react';

const Sidebar = () => {
  const { user, logout } = useAuth();
  const { isMobileOpen, setIsMobileOpen } = useSidebar();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setIsMobileOpen(false);
  }, [location.pathname, setIsMobileOpen]);

  const handleLogout = () => {
    setIsMobileOpen(false);
    logout();
    navigate('/login');
  };

  const navItems =
    user.role === 'admin'
      ? [
          { path: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { path: '/admin/courses', label: 'Course Management', icon: BookOpen },
          { path: '/admin/create-course', label: 'Create Course', icon: PlusCircle },
          { path: '/admin/students', label: 'Student Details', icon: Users },
          { path: '/admin/payments', label: 'Payment Analytics', icon: DollarSign },
          { path: '/admin/upload-pdf', label: 'Upload PDF', icon: FileUp },
          { path: '/admin/create-test', label: 'Create Test', icon: FileQuestion },
        ]
      : user.role === 'student'
      ? [
          { path: '/student/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { path: '/student/courses', label: 'All Courses', icon: BookOpen },
          { path: '/student/my-courses', label: 'My Courses', icon: FileText },
          { path: '/student/analytics', label: 'Analytics', icon: BarChart3 },
          { path: '/student/my-invoices', label: 'My Invoices', icon: Receipt },
          { path: '/student/profile', label: 'My Profile', icon: User },
        ]
      : [];

  const displayName = user.googleProfile?.name || user.username || user.email || 'Student';
  const initials = displayName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      {/* Dedicated Mobile Top Bar */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-40 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200 px-3 flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setIsMobileOpen(!isMobileOpen)}
            aria-label={isMobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={isMobileOpen}
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl text-slate-700 hover:bg-slate-100 active:bg-slate-200 transition flex-shrink-0"
          >
            {isMobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <Link to="/" className="flex items-center gap-2 min-w-0">
            <img src="/mockved.png" alt="MockVed" className="h-7 w-7 object-contain rounded flex-shrink-0" />
            <span className="font-display font-extrabold text-slate-900 text-base truncate">
              {user.role === 'admin' ? 'Admin Panel' : 'MockVed'}
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-2 pr-1">
          {user.googleProfile?.photoUrl ? (
            <img
              src={user.googleProfile.photoUrl}
              alt={displayName}
              className="w-8 h-8 rounded-full object-cover ring-2 ring-slate-100"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 text-xs font-bold flex items-center justify-center">
              {initials}
            </div>
          )}
        </div>
      </div>

      {/* Desktop Fixed Sidebar / Mobile Drawer */}
      <aside
        className={`fixed left-0 top-0 z-50 bg-white border-r border-slate-200 h-screen flex flex-col w-72 max-w-[82vw] lg:w-64 shadow-2xl lg:shadow-none transform transition-transform duration-250 ease-out lg:translate-x-0 ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="px-5 h-16 lg:h-[72px] border-b border-slate-100 flex items-center justify-between flex-shrink-0">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <img src="/mockved.png" alt="MockVed" className="h-9 w-9 object-contain rounded-lg flex-shrink-0" />
            <div className="min-w-0 leading-none">
              <p className="font-display font-extrabold text-slate-900 text-lg tracking-tight">MockVed</p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-indigo-600 mt-1">
                {user.role === 'admin' ? 'Admin Panel' : 'Student Portal'}
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setIsMobileOpen(false)}
            aria-label="Close menu"
            className="lg:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        {user.isAuthenticated && (
          <nav className="flex-1 px-3 py-4 overflow-y-auto">
            <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Menu
            </p>
            <ul className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                return (
                  <li key={item.path}>
                    <Link
                      to={item.path}
                      onClick={() => setIsMobileOpen(false)}
                      className={`flex items-center min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-indigo-50 text-indigo-700 font-semibold'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                      }`}
                    >
                      <Icon
                        className={`w-[18px] h-[18px] flex-shrink-0 ${
                          isActive ? 'text-indigo-600' : 'text-slate-400'
                        }`}
                      />
                      <span className="ml-3 truncate">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}

        {/* User Footer */}
        {user.isAuthenticated && (
          <div className="p-3 border-t border-slate-100 flex-shrink-0 space-y-2">
            <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-100">
              {user.googleProfile?.photoUrl ? (
                <img
                  src={user.googleProfile.photoUrl}
                  alt={displayName}
                  className="w-9 h-9 rounded-full object-cover ring-2 ring-white flex-shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 text-xs font-bold flex items-center justify-center flex-shrink-0">
                  {initials}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900 truncate">{displayName}</p>
                <p className="text-[11px] text-slate-500 capitalize">{user.role}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center justify-center gap-2 w-full min-h-[42px] px-3 py-2 rounded-xl text-sm font-medium text-slate-600 hover:text-red-600 hover:bg-red-50 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Sign out
            </button>
          </div>
        )}
      </aside>

      {/* Mobile overlay */}
      {isMobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-[2px]"
          onClick={() => setIsMobileOpen(false)}
          aria-hidden="true"
        />
      )}
    </>
  );
};

export default Sidebar;
