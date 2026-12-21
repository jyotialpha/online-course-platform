import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { API_BASE_URL } from '../../config/api';
import { 
  BookOpen, 
  FileText, 
  DollarSign,
  ArrowLeft,
  Edit,
  Calendar,
  Users,
  CheckCircle,
  XCircle,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Search,
  Trophy,
  Clock,
  Image as ImageIcon
} from 'lucide-react';

const formatAttemptDate = (dateValue) => {
  if (!dateValue) return '—';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

function CourseView() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedSubjects, setExpandedSubjects] = useState({});
  const [expandedChapters, setExpandedChapters] = useState({});

  // Course students & test attempts state
  const [studentList, setStudentList] = useState([]);
  const [chaptersList, setChaptersList] = useState([]);
  const [studentSummary, setStudentSummary] = useState({
    totalStudents: 0,
    enrolledCount: 0,
    attemptedCount: 0,
  });
  const [selectedChapterId, setSelectedChapterId] = useState('');
  const [studentSearch, setStudentSearch] = useState('');
  const [onlyAttempted, setOnlyAttempted] = useState(false);
  const [studentsLoading, setStudentsLoading] = useState(true);
  const [studentsError, setStudentsError] = useState('');

  useEffect(() => {
    fetchCourse();
  }, [courseId]);

  const fetchCourseStudents = useCallback(
    async (chapterId = selectedChapterId, search = studentSearch) => {
      setStudentsLoading(true);
      setStudentsError('');
      try {
        const token = localStorage.getItem('token');
        const params = new URLSearchParams();
        if (chapterId) params.set('chapterId', chapterId);
        if (search.trim()) params.set('search', search.trim());

        const qs = params.toString();
        const url = `${API_BASE_URL}/api/admin/courses/${courseId}/students${qs ? `?${qs}` : ''}`;
        const response = await fetch(url, {
          headers: { Authorization: `Bearer ${token}` },
          credentials: 'include',
        });

        if (response.ok) {
          const data = await response.json();
          setStudentList(data.data?.students || []);
          setChaptersList(data.data?.chapters || []);
          setStudentSummary(
            data.data?.summary || {
              totalStudents: 0,
              enrolledCount: 0,
              attemptedCount: 0,
            }
          );
        } else {
          const errData = await response.json().catch(() => ({}));
          setStudentsError(errData.message || 'Failed to load students for this course.');
        }
      } catch (err) {
        console.error('Error fetching course students:', err);
        setStudentsError('Network error while loading students.');
      } finally {
        setStudentsLoading(false);
      }
    },
    [courseId, selectedChapterId, studentSearch]
  );

  useEffect(() => {
    fetchCourseStudents(selectedChapterId, studentSearch);
  }, [courseId, selectedChapterId, studentSearch]);

  useEffect(() => {
    if (!loading && location.hash === '#students') {
      const el = document.getElementById('students');
      if (el) {
        setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
      }
    }
  }, [loading, location.hash]);

  const handleFilterChapterStudents = (chapterId) => {
    setSelectedChapterId(chapterId || '');
    setOnlyAttempted(Boolean(chapterId));
    const el = document.getElementById('students');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const fetchCourse = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/admin/courses/${courseId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        credentials: 'include',
      });

      if (response.ok) {
        const data = await response.json();
        setCourse(data.data.course);
      } else {
        setError('Failed to fetch course');
      }
    } catch (error) {
      console.error('Error fetching course:', error);
      setError('Error fetching course');
    } finally {
      setLoading(false);
    }
  };

  const toggleSubject = (subjectIndex) => {
    setExpandedSubjects(prev => ({
      ...prev,
      [subjectIndex]: !prev[subjectIndex]
    }));
  };

  const toggleChapter = (subjectIndex, chapterIndex) => {
    const key = `${subjectIndex}-${chapterIndex}`;
    setExpandedChapters(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const handleEditCourse = () => {
    navigate(`/admin/edit-course/${courseId}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading course...</p>
        </div>
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <XCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <p className="text-red-600 mb-4">{error || 'Course not found'}</p>
          <button
            onClick={() => navigate('/admin/dashboard')}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center mb-6">
            <button
              onClick={() => navigate('/admin/dashboard')}
              className="mr-4 p-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-full transition-colors"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="flex-1">
              <h1 className="text-3xl font-bold text-gray-900">{course.title}</h1>
              <p className="mt-2 text-gray-600">{course.description}</p>
            </div>
            <button
              onClick={handleEditCourse}
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              <Edit className="h-4 w-4 mr-2" />
              Edit Course
            </button>
          </div>

          {/* Course Stats */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
            <div className="bg-white p-4 rounded-lg border border-gray-200">
              <div className="flex items-center">
                <DollarSign className="h-8 w-8 text-green-600 mr-3" />
                <div>
                  <p className="text-sm font-medium text-gray-500">Price</p>
                  <p className="text-2xl font-bold text-gray-900">₹{course.price}</p>
                </div>
              </div>
            </div>
            
            <div className="bg-white p-4 rounded-lg border border-gray-200">
              <div className="flex items-center">
                <BookOpen className="h-8 w-8 text-blue-600 mr-3" />
                <div>
                  <p className="text-sm font-medium text-gray-500">Subjects</p>
                  <p className="text-2xl font-bold text-gray-900">{course.subjects?.length || 0}</p>
                </div>
              </div>
            </div>
            
            <div className="bg-white p-4 rounded-lg border border-gray-200">
              <div className="flex items-center">
                <FileText className="h-8 w-8 text-purple-600 mr-3" />
                <div>
                  <p className="text-sm font-medium text-gray-500">Total Questions</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {course.subjects?.reduce((total, subject) => 
                      total + (subject.chapters?.reduce((chTotal, chapter) => 
                        chTotal + (chapter.questions?.length || 0), 0) || 0), 0) || 0}
                  </p>
                </div>
              </div>
            </div>
            
            <div className="bg-white p-4 rounded-lg border border-gray-200">
              <div className="flex items-center">
                <Calendar className="h-8 w-8 text-orange-600 mr-3" />
                <div>
                  <p className="text-sm font-medium text-gray-500">Created</p>
                  <p className="text-lg font-semibold text-gray-900">
                    {new Date(course.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Course Details */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Course Details</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Title</label>
              <p className="text-gray-900">{course.title}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Price</label>
              <p className="text-gray-900">₹{course.price}</p>
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
              <p className="text-gray-900">{course.description}</p>
            </div>
            {course.thumbnail && (
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">Course Thumbnail</label>
                <div className="mt-2">
                  <img
                    src={course.thumbnail}
                    alt="Course thumbnail"
                    className="w-48 h-36 object-cover rounded-lg border border-gray-200"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Subjects */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">Course Subjects</h2>
          
          {course.subjects && course.subjects.length > 0 ? (
            <div className="space-y-4">
              {course.subjects.map((subject, subjectIndex) => (
                <div key={subjectIndex} className="border border-gray-200 rounded-lg overflow-hidden">
                  <div 
                    className="flex justify-between items-center p-4 bg-blue-50 cursor-pointer hover:bg-blue-100"
                    onClick={() => toggleSubject(subjectIndex)}
                  >
                    <div className="flex items-center">
                      <BookOpen className="h-5 w-5 text-blue-600 mr-3" />
                      <div>
                        <h3 className="font-medium text-gray-900">
                          Subject {subjectIndex + 1}: {subject.title}
                        </h3>
                        <p className="text-sm text-gray-600">{subject.description}</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-4">
                      <span className="text-sm text-gray-500">
                        {subject.chapters?.length || 0} chapters
                      </span>
                      {expandedSubjects[subjectIndex] ? (
                        <ChevronUp className="h-5 w-5 text-gray-500" />
                      ) : (
                        <ChevronDown className="h-5 w-5 text-gray-500" />
                      )}
                    </div>
                  </div>

                  {expandedSubjects[subjectIndex] && (
                    <div className="p-4 border-t border-gray-200">
                      {/* Chapters within Subject */}
                      {subject.chapters && subject.chapters.length > 0 ? (
                        <div className="space-y-4">
                          <h4 className="font-medium text-gray-900 mb-3">Chapters</h4>
                          {subject.chapters.map((chapter, chapterIndex) => {
                            const chapterKey = `${subjectIndex}-${chapterIndex}`;
                            return (
                              <div key={chapterIndex} className="border border-gray-200 rounded-lg overflow-hidden">
                                <div 
                                  className="flex justify-between items-center p-3 bg-gray-50 cursor-pointer hover:bg-gray-100"
                                  onClick={() => toggleChapter(subjectIndex, chapterIndex)}
                                >
                                  <div className="flex items-center">
                                    <FileText className="h-4 w-4 text-gray-600 mr-2" />
                                    <div>
                                      <h5 className="font-medium text-gray-900 text-sm">
                                        Chapter {chapterIndex + 1}: {chapter.title}
                                      </h5>
                                      <p className="text-xs text-gray-600">{chapter.description}</p>
                                    </div>
                                  </div>
                                  <div className="flex items-center space-x-2">
                                    {chapter._id && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleFilterChapterStudents(chapter._id);
                                        }}
                                        className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-purple-50 hover:bg-purple-100 text-purple-700 font-medium transition"
                                        title="View students who took this test"
                                      >
                                        <Users className="h-3 w-3" />
                                        Students
                                      </button>
                                    )}
                                    <span className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-medium">
                                      {Number(chapter.testDuration) > 0
                                        ? `${chapter.testDuration} min total`
                                        : '30 min total'}
                                    </span>
                                    <span className="text-xs text-gray-500">
                                      {chapter.questions?.length || 0} questions
                                    </span>
                                    {expandedChapters[chapterKey] ? (
                                      <ChevronUp className="h-4 w-4 text-gray-500" />
                                    ) : (
                                      <ChevronDown className="h-4 w-4 text-gray-500" />
                                    )}
                                  </div>
                                </div>

                                {expandedChapters[chapterKey] && (
                                  <div className="p-3 border-t border-gray-200">
                                    {/* Chapter PDF */}
                                    {chapter.pdf && (
                                      <div className="mb-4">
                                        <h6 className="font-medium text-gray-900 mb-2 text-sm">Chapter PDF</h6>
                                        <div className="bg-gray-50 rounded-lg p-3 border border-gray-200">
                                          <div className="flex items-center justify-between">
                                            <div className="flex items-center">
                                              <FileText className="h-6 w-6 text-red-600 mr-2" />
                                              <div>
                                                <p className="font-medium text-gray-900 text-sm">Chapter PDF</p>
                                                <p className="text-xs text-gray-600">Click to view or download</p>
                                              </div>
                                            </div>
                                            <a
                                              href={chapter.pdf}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="inline-flex items-center px-2 py-1 border border-transparent text-xs font-medium rounded-md text-white bg-red-600 hover:bg-red-700"
                                            >
                                              View PDF
                                            </a>
                                          </div>
                                        </div>
                                      </div>
                                    )}
                                    
                                    {/* Chapter Questions */}
                                    <div className="space-y-3">
                                      <h6 className="font-medium text-gray-900 text-sm">Questions</h6>
                                      {chapter.questions && chapter.questions.length > 0 ? (
                                        chapter.questions.map((question, questionIndex) => (
                                          <div key={questionIndex} className="bg-gray-50 rounded-lg p-3">
                                            <div className="mb-2">
                                              <h6 className="font-medium text-gray-900 mb-1 text-sm">
                                                Question {questionIndex + 1}
                                              </h6>
                                              <p className="text-gray-700 text-sm">{question.question}</p>
                                              
                                              {/* Question Image Display */}
                                              {question.questionImage && (
                                                <div className="mt-2 mb-3">
                                                  <div className="bg-white rounded-lg p-2 border border-gray-200">
                                                    <img
                                                      src={question.questionImage}
                                                      alt="Question illustration"
                                                      className="max-w-full h-auto rounded-md mx-auto"
                                                      style={{ maxHeight: '200px' }}
                                                      onError={(e) => {
                                                        e.target.style.display = 'none';
                                                        e.target.nextSibling.style.display = 'flex';
                                                      }}
                                                    />
                                                    <div className="w-full h-32 flex items-center justify-center text-gray-400 bg-gray-50 rounded-md" style={{display: 'none'}}>
                                                      <div className="text-center">
                                                        <ImageIcon className="h-8 w-8 mx-auto mb-2" />
                                                        <p className="text-xs">Image not available</p>
                                                      </div>
                                                    </div>
                                                  </div>
                                                </div>
                                              )}
                                            </div>
                                            
                                            <div className="space-y-1 mb-2">
                                              <p className="text-xs font-medium text-gray-700">Options:</p>
                                              {question.options.map((option, optionIndex) => (
                                                <div key={optionIndex} className="flex items-center">
                                                  <span className="mr-2 text-xs font-medium text-gray-700 w-4">
                                                    {String.fromCharCode(65 + optionIndex)}.
                                                  </span>
                                                  <span className={`text-xs ${
                                                    optionIndex === question.correctAnswer 
                                                      ? 'text-green-700 font-semibold' 
                                                      : 'text-gray-700'
                                                  }`}>
                                                    {option}
                                                  </span>
                                                  {optionIndex === question.correctAnswer && (
                                                    <CheckCircle className="h-3 w-3 text-green-600 ml-1" />
                                                  )}
                                                </div>
                                              ))}
                                            </div>
                                            
                                            {question.explanation && (
                                              <div>
                                                <p className="text-xs font-medium text-gray-700 mb-1">Explanation:</p>
                                                <p className="text-xs text-gray-600">{question.explanation}</p>
                                              </div>
                                            )}
                                          </div>
                                        ))
                                      ) : (
                                        <p className="text-gray-500 text-xs">No questions in this chapter</p>
                                      )}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-gray-500 text-sm">No chapters in this subject</p>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <BookOpen className="mx-auto h-12 w-12 text-gray-400 mb-4" />
              <p className="text-gray-500">No subjects added to this course yet.</p>
            </div>
          )}
        </div>

        {/* Course Students & Test Attempts */}
        <div
          id="students"
          className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mt-8 scroll-mt-6"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
            <div>
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-blue-600" />
                <h2 className="text-xl font-semibold text-gray-900">
                  Students &amp; Test Attempts
                </h2>
              </div>
              <p className="text-sm text-gray-500 mt-1">
                {selectedChapterId
                  ? 'Showing students for the selected mock test (most recent attempt first). Click any student to view full details.'
                  : 'All enrolled students and test attempts for this course. Click any student to view full details.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold">
                {studentSummary.enrolledCount} Enrolled
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
                {studentSummary.attemptedCount} Attempted
              </span>
            </div>
          </div>

          {/* Filter Toolbar */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 mb-5">
            <div className="md:col-span-5">
              <label className="sr-only" htmlFor="course-test-filter">
                Filter by test
              </label>
              <select
                id="course-test-filter"
                value={selectedChapterId}
                onChange={(e) => setSelectedChapterId(e.target.value)}
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Tests in This Course</option>
                {chaptersList.map((ch) => (
                  <option key={ch.chapterId} value={ch.chapterId}>
                    {ch.subjectTitle ? `${ch.subjectTitle} — ` : ''}
                    {ch.title} ({ch.questionCount} Qs)
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-4 relative">
              <Search className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Search student name, class, email..."
                className="w-full pl-9 pr-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="md:col-span-3 flex items-center">
              <label className="inline-flex items-center gap-2 text-sm text-gray-700 cursor-pointer select-none px-3 py-2.5 rounded-lg border border-gray-200 bg-gray-50 w-full justify-center hover:bg-gray-100 transition">
                <input
                  type="checkbox"
                  checked={onlyAttempted}
                  onChange={(e) => setOnlyAttempted(e.target.checked)}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Attempted only</span>
              </label>
            </div>
          </div>

          {studentsError && (
            <div className="mb-4 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {studentsError}
            </div>
          )}

          {(() => {
            const visibleStudents = onlyAttempted
              ? studentList.filter((s) => s.attemptsCount > 0)
              : studentList;

            if (studentsLoading) {
              return (
                <div className="py-12 text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-3" />
                  <p className="text-sm text-gray-500">Loading students...</p>
                </div>
              );
            }

            if (visibleStudents.length === 0) {
              return (
                <div className="py-12 text-center border border-dashed border-gray-200 rounded-xl bg-gray-50">
                  <Users className="h-10 w-10 text-gray-300 mx-auto mb-2" />
                  <p className="text-sm font-medium text-gray-700">
                    {onlyAttempted
                      ? 'No student has attempted this test yet.'
                      : 'No students found for this course.'}
                  </p>
                  {onlyAttempted && studentList.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setOnlyAttempted(false)}
                      className="mt-2 text-xs font-semibold text-blue-600 hover:text-blue-700 underline"
                    >
                      Show all enrolled students
                    </button>
                  )}
                </div>
              );
            }

            return (
              <div className="overflow-x-auto border border-gray-200 rounded-xl">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      {selectedChapterId && (
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                          Rank
                        </th>
                      )}
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Student
                      </th>
                      <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Attempts
                      </th>
                      <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Best Score
                      </th>
                      <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Latest Score
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Last Attempt
                      </th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Details
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-100">
                    {visibleStudents.map((student) => (
                      <tr
                        key={student.studentId}
                        onClick={() => navigate(`/admin/student/${student.studentId}`)}
                        className="hover:bg-blue-50/70 cursor-pointer transition-colors"
                      >
                        {selectedChapterId && (
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            {student.rank ? (
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                  student.rank === 1
                                    ? 'bg-amber-100 text-amber-800'
                                    : student.rank <= 3
                                    ? 'bg-blue-100 text-blue-800'
                                    : 'bg-gray-100 text-gray-700'
                                }`}
                              >
                                {student.rank === 1 && <Trophy className="h-3 w-3" />}
                                #{student.rank}
                              </span>
                            ) : (
                              <span className="text-xs text-gray-400">—</span>
                            )}
                          </td>
                        )}
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-3">
                            {student.picture ? (
                              <img
                                src={student.picture}
                                alt={student.name}
                                className="h-9 w-9 rounded-full object-cover border border-gray-200 flex-shrink-0"
                              />
                            ) : (
                              <div className="h-9 w-9 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center flex-shrink-0">
                                {(student.name || 'S').charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-gray-900 truncate">
                                {student.name}
                              </p>
                              <div className="flex items-center gap-2 text-xs text-gray-500">
                                <span className="truncate max-w-[190px]">{student.email}</span>
                                {student.studentClass && (
                                  <span className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 font-medium">
                                    {student.studentClass}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap text-center">
                          {student.attemptsCount > 0 ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700">
                              {student.attemptsCount}
                              {!selectedChapterId && student.testsAttempted > 0
                                ? ` (${student.testsAttempted} ${
                                    student.testsAttempted === 1 ? 'test' : 'tests'
                                  })`
                                : ''}
                            </span>
                          ) : (
                            <span className="text-xs text-gray-400">Not attempted</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap text-center">
                          {student.bestScore !== null ? (
                            <span
                              className={`text-sm font-bold tabular-nums ${
                                student.bestScore >= 75
                                  ? 'text-emerald-600'
                                  : student.bestScore >= 40
                                  ? 'text-amber-600'
                                  : 'text-red-600'
                              }`}
                            >
                              {student.bestScore}%
                            </span>
                          ) : (
                            <span className="text-xs text-gray-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap text-center">
                          {student.latestScore !== null ? (
                            <div>
                              <span className="text-sm font-semibold text-gray-800 tabular-nums">
                                {student.latestScore}%
                              </span>
                              {!selectedChapterId && student.latestChapterTitle && (
                                <p className="text-[11px] text-gray-500 max-w-[140px] truncate mx-auto">
                                  {student.latestChapterTitle}
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          {student.lastTestAt ? (
                            <span className="inline-flex items-center gap-1.5 text-xs text-gray-600">
                              <Clock className="h-3.5 w-3.5 text-gray-400" />
                              {formatAttemptDate(student.lastTestAt)}
                            </span>
                          ) : (
                            <span className="text-xs text-gray-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap text-right">
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600">
                            View
                            <ChevronRight className="h-4 w-4" />
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })()}
        </div>

        {/* Action Buttons */}
        <div className="flex justify-center space-x-4 mt-8">
          <button
            onClick={() => navigate('/admin/dashboard')}
            className="px-6 py-2 border border-gray-300 rounded-md shadow-sm text-base font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            Back to Dashboard
          </button>
          <button
            onClick={handleEditCourse}
            className="px-6 py-2 border border-transparent rounded-md shadow-sm text-base font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            <Edit className="h-4 w-4 mr-2 inline" />
            Edit Course
          </button>
        </div>
      </div>
    </div>
  );
}

export default CourseView;
