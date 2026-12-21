import { useEffect, useState, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Users,
  Search,
  Eye,
  BookOpen,
  Calendar,
  Mail,
  User,
  SortAsc,
  SortDesc,
  GraduationCap,
  Target,
} from 'lucide-react';
import { API_BASE_URL } from '../../config/api';

const StudentDetails = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('lastTestAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalStudents, setTotalStudents] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [paginationLoading, setPaginationLoading] = useState(false);

  const isAdmin = user.isAuthenticated && user.role === 'admin';

  useEffect(() => {
    if (!isAdmin) {
      navigate('/login');
      return;
    }
    fetchStudents(1, '', 'lastTestAt', 'desc', 10);
  }, [isAdmin, navigate]);

  const fetchStudents = async (
    page = 1,
    search = searchTerm,
    sort = sortBy,
    order = sortOrder,
    limit = pageSize
  ) => {
    try {
      const token = localStorage.getItem('token');
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        search: search || '',
        sortBy: sort || 'createdAt',
        sortOrder: order || 'desc',
      });

      const response = await fetch(`${API_BASE_URL}/api/admin/students?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });

      if (response.ok) {
        const data = await response.json();
        setStudents(data.data.students || []);
        setTotalPages(data.pagination?.totalPages || 1);
        setTotalStudents(data.pagination?.totalStudents || 0);
        setCurrentPage(data.pagination?.currentPage || 1);
      } else {
        const errorData = await response.json().catch(() => ({}));
        alert(`Failed to fetch students: ${errorData.message || 'Unknown error'}`);
      }
    } catch (error) {
      alert(`Error fetching students: ${error.message}`);
    } finally {
      setLoading(false);
      setPaginationLoading(false);
    }
  };

  const handlePageChange = (newPage) => {
    setPaginationLoading(true);
    setCurrentPage(newPage);
    fetchStudents(newPage, searchTerm, sortBy, sortOrder);
  };

  const handlePageSizeChange = (newPageSize) => {
    setPaginationLoading(true);
    setPageSize(newPageSize);
    setCurrentPage(1);
    fetchStudents(1, searchTerm, sortBy, sortOrder, newPageSize);
  };

  const searchTimerRef = useRef(null);

  const handleSearch = (value) => {
    setSearchTerm(value);
    setCurrentPage(1);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => {
      setPaginationLoading(true);
      fetchStudents(1, value, sortBy, sortOrder);
    }, 300);
  };

  const handleSort = (field, order) => {
    setPaginationLoading(true);
    setSortBy(field);
    setSortOrder(order);
    setCurrentPage(1);
    fetchStudents(1, searchTerm, field, order);
  };

  const toggleSortOrder = () => {
    const newOrder = sortOrder === 'asc' ? 'desc' : 'asc';
    handleSort(sortBy, newOrder);
  };

  const formatDate = (dateString) =>
    new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });

  if (!isAdmin) return null;

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Student Details</h1>
            <p className="mt-1 text-sm text-slate-600">
              View student profiles, enrollments, all test attempts, scores, and class ranks.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 shadow-sm text-sm font-semibold text-slate-700 self-start">
            <Users className="h-4 w-4 text-indigo-600" />
            <span>{totalStudents} Total Students</span>
          </div>
        </div>

        {/* Management Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-4 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <h2 className="text-lg font-semibold text-slate-900">All Students</h2>
            <div className="flex flex-col sm:flex-row gap-2.5 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-72">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => handleSearch(e.target.value)}
                  placeholder="Search by name, class, or email..."
                  className="pl-9 pr-4 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 w-full"
                />
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={sortBy}
                  onChange={(e) => handleSort(e.target.value, sortOrder)}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="lastTestAt">Recent Test Attempt</option>
                  <option value="createdAt">Join Date</option>
                  <option value="profile.name">Profile Name</option>
                  <option value="googleProfile.name">Google Name</option>
                  <option value="googleProfile.email">Email</option>
                </select>
                <button
                  onClick={toggleSortOrder}
                  aria-label="Toggle sort order"
                  className="p-2 border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  {sortOrder === 'asc' ? (
                    <SortAsc className="h-4 w-4 text-slate-600" />
                  ) : (
                    <SortDesc className="h-4 w-4 text-slate-600" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center items-center py-14">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
            </div>
          ) : students.length === 0 ? (
            <div className="text-center py-14 px-4">
              <Users className="mx-auto h-12 w-12 text-slate-300" />
              <h3 className="mt-2 text-sm font-semibold text-slate-900">No students found</h3>
              <p className="mt-1 text-sm text-slate-500">
                {searchTerm ? 'Try adjusting your search terms.' : 'No students have registered yet.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Student
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Class
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Courses
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Tests &amp; Score
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Joined
                    </th>
                    <th className="px-5 py-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Details
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-slate-100">
                  {students.map((student) => {
                    const displayName =
                      student.profile?.name ||
                      student.googleProfile?.name ||
                      student.email ||
                      'Unknown';
                    const studentClass = student.profile?.studentClass || '';
                    const attempts = student.testSummary?.totalAttempts || 0;
                    const avgScore = student.testSummary?.averageScore || 0;
                    const bestScore = student.testSummary?.bestScore || 0;

                    return (
                      <motion.tr
                        key={student._id}
                        className="hover:bg-slate-50 cursor-pointer transition-colors"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        onClick={() => navigate(`/admin/student/${student._id}`)}
                      >
                        <td className="px-5 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <div className="flex-shrink-0 h-10 w-10">
                              {student.googleProfile?.photoUrl ? (
                                <img
                                  className="h-10 w-10 rounded-full object-cover"
                                  src={student.googleProfile.photoUrl}
                                  alt={displayName}
                                />
                              ) : (
                                <div className="h-10 w-10 rounded-full bg-indigo-100 flex items-center justify-center">
                                  <User className="h-5 w-5 text-indigo-600" />
                                </div>
                              )}
                            </div>
                            <div className="ml-3">
                              <div className="text-sm font-semibold text-slate-900">
                                {displayName}
                              </div>
                              <div className="text-xs text-slate-500 flex items-center gap-1">
                                <Mail className="h-3 w-3" />
                                {student.googleProfile?.email || student.email || 'No email'}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4 whitespace-nowrap">
                          {studentClass ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold">
                              <GraduationCap className="h-3 w-3" />
                              {studentClass}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">Not set</span>
                          )}
                        </td>

                        <td className="px-5 py-4 whitespace-nowrap">
                          <div className="flex items-center text-sm text-slate-900 font-medium">
                            <BookOpen className="h-4 w-4 text-slate-400 mr-1.5" />
                            {student.enrolledCourses?.length || 0}
                          </div>
                        </td>

                        <td className="px-5 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 text-sm font-medium text-slate-900">
                            <Target className="h-4 w-4 text-emerald-500" />
                            <span>{attempts} attempts</span>
                          </div>
                          {attempts > 0 && (
                            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                              Avg {avgScore}% &middot; Best {bestScore}%
                            </p>
                          )}
                          {student.testSummary?.lastTestAt && (
                            <p className="text-[11px] text-indigo-600 font-medium mt-0.5">
                              Last: {new Date(student.testSummary.lastTestAt).toLocaleString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </p>
                          )}
                        </td>

                        <td className="px-5 py-4 whitespace-nowrap">
                          <div className="flex items-center text-xs text-slate-500">
                            <Calendar className="h-3 w-3 mr-1" />
                            {formatDate(student.createdAt)}
                          </div>
                        </td>

                        <td className="px-5 py-4 whitespace-nowrap text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/admin/student/${student._id}`);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View All
                          </button>
                        </td>
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4 relative">
            {paginationLoading && (
              <div className="absolute inset-0 bg-white/75 flex items-center justify-center rounded-lg">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-600" />
              </div>
            )}

            <div className="flex items-center gap-3 text-sm text-slate-600">
              <div className="flex items-center gap-2">
                <span>Show:</span>
                <select
                  value={pageSize}
                  onChange={(e) => handlePageSizeChange(parseInt(e.target.value, 10))}
                  className="px-2 py-1 border border-slate-300 rounded-md text-sm"
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
              </div>
              <span>
                {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, totalStudents)} of{' '}
                {totalStudents}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1 || paginationLoading}
                className="px-3 py-1.5 text-sm font-medium bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50"
              >
                Previous
              </button>
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pageNum;
                if (totalPages <= 5 || currentPage <= 3) pageNum = i + 1;
                else if (currentPage >= totalPages - 2) pageNum = totalPages - 4 + i;
                else pageNum = currentPage - 2 + i;
                return (
                  <button
                    key={pageNum}
                    onClick={() => handlePageChange(pageNum)}
                    className={`px-3 py-1.5 text-sm font-medium rounded-md ${
                      currentPage === pageNum
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white text-slate-600 border border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}
              <button
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages || paginationLoading}
                className="px-3 py-1.5 text-sm font-medium bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default StudentDetails;
