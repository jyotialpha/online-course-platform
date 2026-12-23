import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { API_BASE_URL } from '../../config/api';
import { printHtml } from '../../utils/printHtml';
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
  Download,
  Image as ImageIcon
} from 'lucide-react';

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatDurationShort = (seconds) => {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  if (s === 0) return '—';
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${rem.toString().padStart(2, '0')}s`;
};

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
    async (chapterId = selectedChapterId, search = studentSearch, signal) => {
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
          signal,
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
        if (err.name === 'AbortError') return;
        console.error('Error fetching course students:', err);
        setStudentsError('Network error while loading students.');
      } finally {
        if (!signal?.aborted) setStudentsLoading(false);
      }
    },
    [courseId, selectedChapterId, studentSearch]
  );

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetchCourseStudents(selectedChapterId, studentSearch, controller.signal);
    }, studentSearch ? 300 : 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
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

  const handleDownloadRankReportPDF = () => {
    const activeChapter = chaptersList.find((c) => c.chapterId === selectedChapterId);
    const reportTitle = activeChapter
      ? `Mock Test Rank Report — ${activeChapter.title}`
      : `Course Performance & Rank Report`;
    const testSubtitle = activeChapter
      ? `${activeChapter.subjectTitle ? `${activeChapter.subjectTitle} • ` : ''}${activeChapter.title} (${activeChapter.questionCount} Questions • ${activeChapter.testDuration} min)`
      : `All Mock Tests in ${course?.title || 'Course'}`;

    const attempted = studentList
      .filter((s) => s.attemptsCount > 0)
      .sort((a, b) => {
        if (a.rank && b.rank) return a.rank - b.rank;
        if (b.bestScore !== a.bestScore) return (b.bestScore || 0) - (a.bestScore || 0);
        return (a.bestTimeSpent || 0) - (b.bestTimeSpent || 0);
      });
    const notAttempted = studentList.filter((s) => !s.attemptsCount || s.attemptsCount === 0);
    const orderedForPdf = onlyAttempted ? attempted : [...attempted, ...notAttempted];

    const top3 = attempted.slice(0, 3);
    const avgScore =
      attempted.length > 0
        ? Math.round(attempted.reduce((sum, s) => sum + (Number(s.bestScore) || 0), 0) / attempted.length)
        : 0;
    const topScore = attempted.length > 0 ? Math.max(...attempted.map((s) => Number(s.bestScore) || 0)) : 0;
    const generatedAt = new Date().toLocaleString('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });

    const absLogoUrl = `${window.location.origin}/linnetclasses-logo.jpg`;

    const medalStyles = {
      1: { label: 'RANK #1 • GOLD', bg: '#fff8e1', border: '#d99b1e', badge: '#d99b1e', text: '#7c4e04' },
      2: { label: 'RANK #2 • SILVER', bg: '#f1f5f9', border: '#64748b', badge: '#64748b', text: '#334155' },
      3: { label: 'RANK #3 • BRONZE', bg: '#fff1e6', border: '#c26d27', badge: '#c26d27', text: '#7c3a0f' },
    };

    const top3Html =
      top3.length > 0
        ? `
      <div class="podium-section">
        <div class="section-heading">TOP PERFORMERS (MERIT PODIUM)</div>
        <div class="podium-grid">
          ${top3
            .map((st, idx) => {
              const r = st.rank || idx + 1;
              const style = medalStyles[r] || medalStyles[3];
              return `
              <div class="podium-card" style="background:${style.bg};border:1.5px solid ${style.border};">
                <div class="podium-badge" style="background:${style.badge};">${style.label}</div>
                <div class="podium-name">${escapeHtml(st.name)}</div>
                <div class="podium-meta">${escapeHtml(st.studentClass || 'Class —')}</div>
                <div class="podium-score-row">
                  <div>
                    <div class="pm-lbl">BEST SCORE</div>
                    <div class="pm-val" style="color:${style.text};">${escapeHtml(st.bestScore)}%</div>
                  </div>
                  <div>
                    <div class="pm-lbl">ATTEMPTS</div>
                    <div class="pm-val-sm">${escapeHtml(st.attemptsCount)}</div>
                  </div>
                  <div>
                    <div class="pm-lbl">BEST TIME</div>
                    <div class="pm-val-sm">${escapeHtml(formatDurationShort(st.bestTimeSpent))}</div>
                  </div>
                </div>
              </div>`;
            })
            .join('')}
        </div>
      </div>`
        : '';

    const rowsHtml = orderedForPdf
      .map((s) => {
        const isTop1 = s.rank === 1;
        const isTop2 = s.rank === 2;
        const isTop3 = s.rank === 3;
        const rowClass = isTop1
          ? 'row-rank-1'
          : isTop2
          ? 'row-rank-2'
          : isTop3
          ? 'row-rank-3'
          : '';
        const rankBadge = s.rank
          ? `<span class="rank-pill ${isTop1 ? 'r1' : isTop2 ? 'r2' : isTop3 ? 'r3' : 'rn'}">#${s.rank}</span>`
          : `<span class="muted">—</span>`;
        const scoreClass =
          s.bestScore === null
            ? 'muted'
            : s.bestScore >= 75
            ? 'score-high'
            : s.bestScore >= 40
            ? 'score-mid'
            : 'score-low';

        const integrityText =
          s.attemptsCount === 0
            ? '—'
            : s.autoSubmittedCount > 0
            ? `Auto-Sub (${s.maxTabSwitches} sw)`
            : s.totalTabSwitches > 0 || s.totalCopyAttempts > 0
            ? `${s.totalTabSwitches || 0} sw / ${s.totalCopyAttempts || 0} cp`
            : 'Clean';

        return `
          <tr class="${rowClass}">
            <td class="tc">${rankBadge}</td>
            <td>
              <div class="st-name">${escapeHtml(s.name)}</div>
              <div class="st-email">${escapeHtml(s.email || '')}</div>
            </td>
            <td class="tc">${escapeHtml(s.studentClass || '—')}</td>
            <td class="tc">${s.attemptsCount > 0 ? escapeHtml(s.attemptsCount) : '<span class="muted">0</span>'}</td>
            <td class="tc"><span class="${scoreClass}">${s.bestScore !== null ? `${escapeHtml(s.bestScore)}%` : '—'}</span></td>
            <td class="tc">${s.latestScore !== null ? `${escapeHtml(s.latestScore)}%` : '—'}</td>
            <td class="tc">${s.attemptsCount > 0 ? escapeHtml(formatDurationShort(s.bestTimeSpent)) : '—'}</td>
            <td class="tc" style="font-size:9px;font-weight:700;color:${
              s.autoSubmittedCount > 0
                ? '#dc2626'
                : s.totalTabSwitches > 0 || s.totalCopyAttempts > 0
                ? '#b45309'
                : s.attemptsCount > 0
                ? '#059669'
                : '#94a3b8'
            };">${escapeHtml(integrityText)}</td>
            <td class="tl date-cell">${s.lastTestAt ? escapeHtml(formatAttemptDate(s.lastTestAt)) : '<span class="muted">Not attempted</span>'}</td>
          </tr>`;
      })
      .join('');

    printHtml(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(reportTitle)} - Linnet Classes</title>
  <style>
    @page { size: A4 landscape; margin: 10mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { margin: 0; font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; background: #fff; }
    .header {
      display: flex; align-items: center; justify-content: space-between;
      border-bottom: 3px solid #c8942e; padding: 10px 14px 12px;
      background: linear-gradient(90deg, #f8fafc 0%, #eff6ff 100%);
      border-top: 5px solid #062a56;
    }
    .brand { display: flex; align-items: center; gap: 14px; }
    .logo { height: 52px; width: auto; object-fit: contain; mix-blend-mode: multiply; }
    .org-title { font-size: 18px; font-weight: 800; color: #062a56; letter-spacing: 0.4px; margin: 0; }
    .org-sub { font-size: 10px; font-weight: 700; color: #9e7322; letter-spacing: 1.5px; margin: 2px 0 0; }
    .report-meta { text-align: right; }
    .report-title { font-size: 15px; font-weight: 800; color: #062a56; margin: 0; }
    .report-sub { font-size: 11px; color: #334155; margin: 3px 0 0; font-weight: 600; }
    .report-date { font-size: 9.5px; color: #64748b; margin: 3px 0 0; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 12px 0; }
    .kpi { border: 1px solid #cbd5e1; border-left: 4px solid #062a56; border-radius: 6px; padding: 8px 12px; background: #f8fafc; }
    .kpi.gold { border-left-color: #c8942e; }
    .kpi.green { border-left-color: #059669; }
    .kpi-lbl { font-size: 9px; font-weight: 700; color: #64748b; letter-spacing: 0.8px; text-transform: uppercase; }
    .kpi-val { font-size: 18px; font-weight: 800; color: #062a56; margin-top: 2px; }
    .section-heading { font-size: 10px; font-weight: 800; color: #062a56; letter-spacing: 1.4px; margin: 12px 0 6px; text-transform: uppercase; }
    .podium-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 12px; }
    .podium-card { border-radius: 8px; padding: 10px 12px; text-align: center; }
    .podium-badge { display: inline-block; color: #fff; font-size: 8.5px; font-weight: 800; letter-spacing: 1px; padding: 2px 8px; border-radius: 999px; margin-bottom: 6px; }
    .podium-name { font-size: 13.5px; font-weight: 800; color: #062a56; }
    .podium-meta { font-size: 10px; color: #475569; margin: 2px 0 8px; font-weight: 600; }
    .podium-score-row { display: grid; grid-template-columns: repeat(3, 1fr); border-top: 1px solid rgba(15,23,42,0.1); padding-top: 6px; gap: 4px; }
    .pm-lbl { font-size: 7.5px; font-weight: 700; color: #64748b; }
    .pm-val { font-size: 14px; font-weight: 800; }
    .pm-val-sm { font-size: 11.5px; font-weight: 700; color: #0f172a; }
    table { width: 100%; border-collapse: collapse; margin-top: 4px; font-size: 10.5px; }
    thead th { background: #062a56; color: #fff; padding: 8px 6px; font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.6px; }
    tbody td { padding: 7px 6px; border-bottom: 1px solid #e2e8f0; vertical-align: middle; }
    .row-rank-1 { background: #fff9db !important; font-weight: 600; }
    .row-rank-2 { background: #f1f5f9 !important; font-weight: 600; }
    .row-rank-3 { background: #fff1e6 !important; font-weight: 600; }
    .rank-pill { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 9.5px; font-weight: 800; }
    .rank-pill.r1 { background: #d99b1e; color: #fff; }
    .rank-pill.r2 { background: #64748b; color: #fff; }
    .rank-pill.r3 { background: #c26d27; color: #fff; }
    .rank-pill.rn { background: #e2e8f0; color: #0f172a; }
    .st-name { font-weight: 700; color: #0f172a; }
    .st-email { font-size: 9px; color: #64748b; }
    .tc { text-align: center; }
    .tl { text-align: left; }
    .date-cell { font-size: 9.5px; color: #334155; }
    .muted { color: #94a3b8; }
    .score-high { color: #059669; font-weight: 800; }
    .score-mid { color: #b45309; font-weight: 800; }
    .score-low { color: #dc2626; font-weight: 800; }
    .footer { display: flex; justify-content: space-between; align-items: center; margin-top: 16px; padding-top: 8px; border-top: 1.5px solid #cbd5e1; font-size: 9.5px; color: #475569; }
    .dir-sig { text-align: right; }
    .dir-name { font-weight: 800; color: #062a56; font-size: 10px; }
    .dir-role { color: #9e7322; font-weight: 700; font-size: 9px; }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand">
      <img src="${escapeHtml(absLogoUrl)}" alt="Linnet Classes" class="logo" />
      <div>
        <h1 class="org-title">LINNET CLASSES</h1>
        <p class="org-sub">BHUBANESWAR, ODISHA</p>
      </div>
    </div>
    <div class="report-meta">
      <p class="report-title">${escapeHtml(reportTitle)}</p>
      <p class="report-sub">Course: ${escapeHtml(course?.title || '')} &nbsp;|&nbsp; ${escapeHtml(testSubtitle)}</p>
      <p class="report-date">Generated on: ${escapeHtml(generatedAt)}</p>
    </div>
  </div>

  <div class="kpi-grid">
    <div class="kpi">
      <div class="kpi-lbl">Total Enrolled</div>
      <div class="kpi-val">${escapeHtml(studentSummary.enrolledCount)}</div>
    </div>
    <div class="kpi green">
      <div class="kpi-lbl">Students Attempted</div>
      <div class="kpi-val">${escapeHtml(attempted.length)}</div>
    </div>
    <div class="kpi gold">
      <div class="kpi-lbl">Highest Score</div>
      <div class="kpi-val">${escapeHtml(topScore)}%</div>
    </div>
    <div class="kpi">
      <div class="kpi-lbl">Average Best Score</div>
      <div class="kpi-val">${escapeHtml(avgScore)}%</div>
    </div>
  </div>

  ${top3Html}

  <div class="section-heading">Complete Student Merit &amp; Rank List (${orderedForPdf.length} Students)</div>
  <table>
    <thead>
      <tr>
        <th style="width:6%;">Rank</th>
        <th style="width:24%;text-align:left;">Student Name &amp; Email</th>
        <th style="width:9%;">Class</th>
        <th style="width:7%;">Att.</th>
        <th style="width:9%;">Best</th>
        <th style="width:9%;">Latest</th>
        <th style="width:9%;">Time</th>
        <th style="width:11%;">Integrity</th>
        <th style="width:16%;text-align:left;">Last Attempt</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml || '<tr><td colspan="9" class="tc muted" style="padding:20px;">No students found for this selection.</td></tr>'}
    </tbody>
  </table>

  <div class="footer">
    <div>Official Academic Rank Report &bull; Linnet Classes, Bhubaneswar, Odisha</div>
    <div class="dir-sig">
      <div class="dir-name">MANAS KUMAR SANKHUA</div>
      <div class="dir-role">Director, Linnet Classes</div>
    </div>
  </div>
</body>
</html>`);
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
                                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                                      Number(chapter.maxAttempts) > 0
                                        ? 'bg-amber-50 text-amber-700'
                                        : 'bg-slate-100 text-slate-600'
                                    }`}>
                                      {Number(chapter.maxAttempts) > 0
                                        ? `Max ${chapter.maxAttempts} ${Number(chapter.maxAttempts) === 1 ? 'attempt' : 'attempts'}`
                                        : 'Unlimited'}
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
                                                    <div className="w-full h-32 flex items-center justify-center text-gray-400 bg-gray-50 rounded-md" style={{ display: 'none' }}>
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
                                                  <span className={`text-xs ${optionIndex === question.correctAnswer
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
              <button
                type="button"
                onClick={handleDownloadRankReportPDF}
                disabled={studentsLoading || studentList.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062a56] hover:bg-[#0a3c78] text-white text-xs font-semibold shadow-sm transition disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                Download Rank PDF
              </button>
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
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${student.rank === 1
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
                            <div className="flex flex-col items-center gap-1">
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700">
                                {student.attemptsCount}
                                {!selectedChapterId && student.testsAttempted > 0
                                  ? ` (${student.testsAttempted} ${student.testsAttempted === 1 ? 'test' : 'tests'
                                  })`
                                  : ''}
                              </span>
                              {student.autoSubmittedCount > 0 ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700">
                                  Auto-Sub ({student.maxTabSwitches} sw)
                                </span>
                              ) : student.totalTabSwitches > 0 || student.totalCopyAttempts > 0 ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                                  ⚠ {student.totalTabSwitches || 0} sw
                                  {student.totalCopyAttempts > 0 ? ` · ${student.totalCopyAttempts} cp` : ''}
                                </span>
                              ) : null}
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400">Not attempted</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap text-center">
                          {student.bestScore !== null ? (
                            <span
                              className={`text-sm font-bold tabular-nums ${student.bestScore >= 75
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
