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
  GraduationCap,
  User,
  BarChart3,
  Users,
  DollarSign,
  Receipt,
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
          { path: '/admin/dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-5 h-5" /> },
          { path: '/admin/create-course', label: 'Create Course', icon: <PlusCircle className="w-5 h-5" /> },
          { path: '/admin/students', label: 'Student Details', icon: <Users className="w-5 h-5" /> },
          { path: '/admin/payments', label: 'Payment Analytics', icon: <DollarSign className="w-5 h-5" /> },
          { path: '/admin/upload-pdf', label: 'Upload PDF', icon: <FileUp className="w-5 h-5" /> },
          { path: '/admin/create-test', label: 'Create Test', icon: <FileQuestion className="w-5 h-5" /> },
        ]
      : user.role === 'student'
      ? [
          { path: '/student/dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-5 h-5" /> },
          { path: '/student/courses', label: 'All Courses', icon: <BookOpen className="w-5 h-5" /> },
          { path: '/student/my-courses', label: 'My Courses', icon: <FileText className="w-5 h-5" /> },
          { path: '/student/my-invoices', label: 'My Invoices', icon: <Receipt className="w-5 h-5" /> },
          { path: '/student/analytics', label: 'Analytics', icon: <BarChart3 className="w-5 h-5" /> },
        ]
      : [];

  const displayName = user.googleProfile?.name || user.username || user.email || 'Account';

  return (
    <>
      {/* Dedicated Mobile Top Header Bar (prevents hamburger button from overlapping page headings) */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-40 h-14 bg-slate-900/95 backdrop-blur-md border-b border-white/10 px-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setIsMobileOpen(!isMobileOpen)}
            aria-label={isMobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={isMobileOpen}
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg text-white hover:bg-white/10 active:bg-white/15 transition-colors flex-shrink-0"
          >
            {isMobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <Link to="/" className="flex items-center gap-2 min-w-0">
            <img src="/mockved.png" alt="MockVed" className="h-7 w-7 object-contain rounded flex-shrink-0" />
            <span className="font-display font-bold text-white text-base truncate">
              {user.role === 'admin' ? 'Admin Panel' : 'MockVed'}
            </span>
          </Link>
        </div>

        <span className="text-xs font-medium text-slate-300 truncate max-w-[120px] pr-1">
          {displayName}
        </span>
      </div>

      {/* Sidebar Drawer */}
      <aside
        className={`fixed left-0 top-0 z-50 bg-blue-900 text-white h-screen flex flex-col w-72 max-w-[82vw] lg:w-64 shadow-2xl lg:shadow-none transform transition-transform duration-250 ease-out lg:translate-x-0 ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-blue-700 flex-shrink-0">
              {user.role === 'student' ? (
                <GraduationCap className="w-5 h-5 text-white" />
              ) : (
                <User className="w-5 h-5 text-white" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-white truncate">
                {user.role === 'admin' ? 'Admin Panel' : 'Student Portal'}
              </h2>
              <p className="text-xs text-blue-200 truncate">{displayName}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsMobileOpen(false)}
            aria-label="Close menu"
            className="lg:hidden p-2 rounded-lg text-blue-100 hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {user.isAuthenticated && (
          <nav className="flex-grow p-3 overflow-y-auto">
            <ul className="space-y-1.5">
              {navItems.map((item) => {
                const isActive = location.pathname === item.path;
                return (
                  <li key={item.path}>
                    <Link
                      to={item.path}
                      onClick={() => setIsMobileOpen(false)}
                      className={`flex items-center min-h-[46px] px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-blue-700 text-white shadow-sm'
                          : 'text-blue-100 hover:bg-blue-800'
                      }`}
                    >
                      <span className="flex-shrink-0">{item.icon}</span>
                      <span className="ml-3">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
              <li className="pt-2 mt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center w-full min-h-[46px] px-3.5 py-2.5 rounded-xl text-sm font-medium text-blue-100 hover:bg-red-500/20 hover:text-red-200 transition-colors"
                >
                  <LogOut className="w-5 h-5 flex-shrink-0" />
                  <span className="ml-3">Logout</span>
                </button>
              </li>
            </ul>
          </nav>
        )}
      </aside>

      {/* Mobile overlay */}
      {isMobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-[2px]"
          onClick={() => setIsMobileOpen(false)}
          aria-hidden="true"
        />
      )}
    </>
  );
};

export default Sidebar;
