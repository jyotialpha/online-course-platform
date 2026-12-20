import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/AuthContext';
import { SidebarProvider, useSidebar } from './context/SidebarContext';
import Navbar from './components/common/Navbar';
import Sidebar from './components/common/Sidebar';
import Footer from './components/common/Footer';
import ScrollToTop from './components/common/ScrollToTop';
import Homepage from './pages/Homepage';
import StudentDashboard from './pages/StudentDashboard';
import StudentCourses from './pages/StudentCourses';
import MyCourses from './pages/MyCourses';
import MyInvoices from './pages/MyInvoices';
import StudentProfile from './pages/StudentProfile';
import CourseLearning from './pages/CourseLearning';
import MockTest from './pages/MockTest';
import PerformanceAnalytics from './components/student/PerformanceAnalytics';
import AdminDashboard from './pages/AdminDashboard';
import CourseForm from './components/admin/CourseForm';
import CourseEditForm from './components/admin/CourseEditForm';
import CourseView from './components/admin/CourseView';
import PDFUploadForm from './components/admin/PDFUploadForm';
import MockTestForm from './components/admin/MockTestForm';
import StudentDetails from './pages/admin/StudentDetails';
import StudentDetailView from './pages/admin/StudentDetailView';
import PaymentAnalytics from './pages/admin/PaymentAnalytics';
import Login from './pages/Login';
import ProtectedRoute from './components/common/ProtectedRoute';
import CancellationRefund from './pages/CancellationRefund';
import TermsConditions from './pages/TermsConditions';
import Shipping from './pages/Shipping';
import Privacy from './pages/Privacy';
import ContactUs from './pages/ContactUs';
import About from './pages/About';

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
                  <AdminDashboard />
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
