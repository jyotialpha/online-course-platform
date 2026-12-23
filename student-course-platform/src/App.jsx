import { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/AuthContext';
import { SidebarProvider, useSidebar } from './context/SidebarContext';
import Navbar from './components/common/Navbar';
import Sidebar from './components/common/Sidebar';
import Footer from './components/common/Footer';
import ScrollToTop from './components/common/ScrollToTop';
import ProtectedRoute from './components/common/ProtectedRoute';
import Homepage from './pages/Homepage';

// Route-level code splitting for faster initial mobile load
const Login = lazy(() => import('./pages/Login'));
const StudentDashboard = lazy(() => import('./pages/StudentDashboard'));
const StudentCourses = lazy(() => import('./pages/StudentCourses'));
const MyCourses = lazy(() => import('./pages/MyCourses'));
const MyInvoices = lazy(() => import('./pages/MyInvoices'));
const StudentProfile = lazy(() => import('./pages/StudentProfile'));
const CourseLearning = lazy(() => import('./pages/CourseLearning'));
const MockTest = lazy(() => import('./pages/MockTest'));
const PerformanceAnalytics = lazy(() => import('./components/student/PerformanceAnalytics'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const CourseForm = lazy(() => import('./components/admin/CourseForm'));
const CourseEditForm = lazy(() => import('./components/admin/CourseEditForm'));
const CourseView = lazy(() => import('./components/admin/CourseView'));
const PDFUploadForm = lazy(() => import('./components/admin/PDFUploadForm'));
const MockTestForm = lazy(() => import('./components/admin/MockTestForm'));
const StudentDetails = lazy(() => import('./pages/admin/StudentDetails'));
const StudentDetailView = lazy(() => import('./pages/admin/StudentDetailView'));
const PaymentAnalytics = lazy(() => import('./pages/admin/PaymentAnalytics'));
const CancellationRefund = lazy(() => import('./pages/CancellationRefund'));
const TermsConditions = lazy(() => import('./pages/TermsConditions'));
const Shipping = lazy(() => import('./pages/Shipping'));
const Privacy = lazy(() => import('./pages/Privacy'));
const ContactUs = lazy(() => import('./pages/ContactUs'));
const About = lazy(() => import('./pages/About'));

const RouteLoader = () => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <div className="w-9 h-9 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
  </div>
);

function AppContent() {
  const { user } = useAuth();
  const { isOpen } = useSidebar();
  const location = useLocation();

  // Debug logs to check state
  // console.log('User:', user);
  // console.log('Location:', location.pathname);
  
  // Show sidebar only for authenticated users on /student/* or /admin/* routes
  const showSidebar = user.isAuthenticated && 
    (location.pathname.startsWith('/student/') || location.pathname.startsWith('/admin/'));
  // console.log('Show Sidebar:', showSidebar);

  return (
    <div className="min-h-screen bg-gray-100">
      <ScrollToTop />
      {showSidebar && <Sidebar />}
      <div className={`flex flex-col min-h-screen overflow-x-hidden transition-all duration-300 ${showSidebar ? 'lg:ml-64 pt-14 lg:pt-0' : ''}`}>
        {!showSidebar && <Navbar />}
        <main className="flex-grow">
          <Suspense fallback={<RouteLoader />}>
            <Routes>
            <Route path="/" element={<Homepage />} />
            <Route 
              path="/student/dashboard" 
              element={
                <ProtectedRoute allowedRoles={['student']}>
                  <StudentDashboard />
                </ProtectedRoute>
              }
            />
            <Route 
              path="/student/courses" 
              element={
                <ProtectedRoute allowedRoles={['student']}>
                  <StudentCourses />
                </ProtectedRoute>
              }
            />
            <Route 
              path="/student/my-courses" 
              element={
                <ProtectedRoute allowedRoles={['student']}>
                  <MyCourses />
                </ProtectedRoute>
              }
            />
            <Route 
              path="/student/my-invoices" 
              element={
                <ProtectedRoute allowedRoles={['student']}>
                  <MyInvoices />
                </ProtectedRoute>
              }
            />
            <Route 
              path="/student/course/:courseId" 
              element={
                <ProtectedRoute allowedRoles={['student']}>
                  <CourseLearning />
                </ProtectedRoute>
              }
            />
            <Route 
              path="/student/course/:courseId/subject/:subjectIndex/chapter/:chapterIndex/test" 
              element={
                <ProtectedRoute allowedRoles={['student']}>
                  <MockTest />
                </ProtectedRoute>
              }
            />
            <Route 
              path="/student/course/:courseId/chapter/:chapterIndex/test" 
              element={
                <ProtectedRoute allowedRoles={['student']}>
                  <MockTest />
                </ProtectedRoute>
              }
            />
            <Route 
              path="/student/analytics" 
              element={
                <ProtectedRoute allowedRoles={['student']}>
                  <PerformanceAnalytics />
                </ProtectedRoute>
              }
            />
            <Route 
              path="/student/profile" 
              element={
                <ProtectedRoute allowedRoles={['student']}>
                  <StudentProfile />
                </ProtectedRoute>
              }
            />
            <Route 
              path="/admin/dashboard" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboard view="dashboard" />
                </ProtectedRoute>
              }
            />
            <Route 
              path="/admin/courses" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboard view="courses" />
                </ProtectedRoute>
              }
            />
            <Route path="/login" element={<Login />} />
            <Route 
              path="/admin/create-course" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <CourseForm />
                </ProtectedRoute>
              }
            />
            <Route 
              path="/admin/edit-course/:courseId" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <CourseEditForm />
                </ProtectedRoute>
              }
            />
            <Route 
              path="/admin/view-course/:courseId" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <CourseView />
                </ProtectedRoute>
              }
            />
            <Route 
              path="/admin/upload-pdf" 
              element={
                <ProtectedRoute allowedRoles={['admin']} >
                  <PDFUploadForm />
                </ProtectedRoute>
              }
            />
            <Route 
              path="/admin/create-test" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <MockTestForm />
                </ProtectedRoute>
              }
            />
            <Route 
              path="/admin/students" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <StudentDetails />
                </ProtectedRoute>
              }
            />
            <Route 
              path="/admin/student/:studentId" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <StudentDetailView />
                </ProtectedRoute>
              }
            />
            <Route 
              path="/admin/payments" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <PaymentAnalytics />
                </ProtectedRoute>
              }
            />
            <Route path="/about" element={<About />} />
            <Route path="/cancellation-refund" element={<CancellationRefund />} />
            <Route path="/terms-conditions" element={<TermsConditions />} />
            <Route path="/shipping" element={<Shipping />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/contact-us" element={<ContactUs />} />
            </Routes>
          </Suspense>
        </main>
        <Footer />
      </div>
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <SidebarProvider>
        <Router>
          <AppContent />
        </Router>
      </SidebarProvider>
    </AuthProvider>
  );
}

export default App;
