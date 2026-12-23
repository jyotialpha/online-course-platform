const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const Course = require('../models/Course');
const { authenticateToken, restrictTo } = require('../middleware/auth');

const router = express.Router();

const ORGANIZATION_NAME = 'linnetclasses';

const getBestAttempt = (attempts) => {
  if (!attempts || attempts.length === 0) return null;
  return attempts.reduce((best, curr) => {
    if (!best) return curr;
    if (curr.score !== best.score) return curr.score > best.score ? curr : best;
    const currTime = Number(curr.timeSpent) || 0;
    const bestTime = Number(best.timeSpent) || 0;
    if (currTime !== bestTime) return currTime < bestTime ? curr : best;
    return new Date(curr.completedAt) < new Date(best.completedAt) ? curr : best;
  }, null);
};

const computeChapterRanking = async (courseId, chapterId, currentUserId) => {
  const courseIdStr = courseId.toString();
  const chapterIdStr = chapterId.toString();
  const currentUserIdStr = currentUserId.toString();
  const courseObjectId = mongoose.Types.ObjectId.isValid(courseIdStr)
    ? new mongoose.Types.ObjectId(courseIdStr)
    : courseIdStr;

  const enrolledStudents = await User.find({
    role: 'student',
    'enrolledCourses.courseId': courseObjectId
  })
    .select(
      'profile googleProfile.name username testResults._id testResults.courseId testResults.chapterId testResults.attemptNumber testResults.score testResults.correctAnswers testResults.totalQuestions testResults.timeSpent testResults.completedAt'
    )
    .lean();

  const totalEnrolled = enrolledStudents.length;
  const entries = [];
  let currentUserAttempts = [];

  for (const student of enrolledStudents) {
    const attempts = (student.testResults || []).filter(
      (r) =>
        r.courseId &&
        r.chapterId &&
        r.courseId.toString() === courseIdStr &&
        r.chapterId.toString() === chapterIdStr
    );

    const isCurrentUser = student._id.toString() === currentUserIdStr;
    if (isCurrentUser) {
      currentUserAttempts = attempts;
    }

    if (attempts.length > 0) {
      const best = getBestAttempt(attempts);
      const displayName =
        student.profile?.name || student.googleProfile?.name || student.username || 'Student';
      entries.push({
        userId: student._id.toString(),
        name: displayName,
        studentClass: student.profile?.studentClass || '',
        bestScore: best.score,
        correctAnswers: best.correctAnswers,
        totalQuestions: best.totalQuestions,
        timeSpent: Number(best.timeSpent) || 0,
        completedAt: best.completedAt,
        attempts: attempts.length,
        isCurrentUser
      });
    }
  }

  // Sort: highest bestScore, then fastest timeSpent, then earliest completion
  entries.sort((a, b) => {
    if (b.bestScore !== a.bestScore) return b.bestScore - a.bestScore;
    if (a.timeSpent !== b.timeSpent) return a.timeSpent - b.timeSpent;
    return new Date(a.completedAt) - new Date(b.completedAt);
  });

  const ranked = entries.map((entry, idx) => ({
    ...entry,
    rank: idx + 1
  }));

  const currentEntry = ranked.find((e) => e.isCurrentUser) || null;
  const bestCurrentAttempt = getBestAttempt(currentUserAttempts);

  // Build attempt history (newest first) with attemptNumber and isBest flag
  const chronological = [...currentUserAttempts].sort(
    (a, b) => new Date(a.completedAt) - new Date(b.completedAt)
  );
  const attemptHistory = chronological
    .map((attempt, idx) => ({
      _id: attempt._id,
      attemptNumber: attempt.attemptNumber || idx + 1,
      score: attempt.score,
      correctAnswers: attempt.correctAnswers,
      totalQuestions: attempt.totalQuestions,
      timeSpent: Number(attempt.timeSpent) || 0,
      completedAt: attempt.completedAt,
      isBest:
        bestCurrentAttempt &&
        attempt._id &&
        bestCurrentAttempt._id &&
        attempt._id.toString() === bestCurrentAttempt._id.toString()
    }))
    .reverse();

  // Public leaderboard (no userId or private email exposed)
  const leaderboard = ranked.slice(0, 10).map((e) => ({
    rank: e.rank,
    name: e.name,
    studentClass: e.studentClass || '',
    bestScore: e.bestScore,
    correctAnswers: e.correctAnswers,
    totalQuestions: e.totalQuestions,
    timeSpent: e.timeSpent,
    attempts: e.attempts,
    isCurrentUser: e.isCurrentUser
  }));

  return {
    rank: currentEntry ? currentEntry.rank : null,
    totalParticipants: ranked.length,
    totalEnrolled,
    bestScore: bestCurrentAttempt ? bestCurrentAttempt.score : null,
    bestAttempt: bestCurrentAttempt
      ? {
          score: bestCurrentAttempt.score,
          correctAnswers: bestCurrentAttempt.correctAnswers,
          totalQuestions: bestCurrentAttempt.totalQuestions,
          timeSpent: Number(bestCurrentAttempt.timeSpent) || 0,
          completedAt: bestCurrentAttempt.completedAt
        }
      : null,
    attemptsCount: currentUserAttempts.length,
    attemptHistory,
    leaderboard
  };
};

// Get student profile (name & class used on certificates and leaderboard)
router.get('/profile', authenticateToken, restrictTo('student'), async (req, res) => {
  try {
    const user = await User.findById(req.user.id)
      .select('profile googleProfile email username role')
      .lean();
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.json({
      success: true,
      data: {
        profile: {
          name: user.profile?.name || user.googleProfile?.name || user.username || '',
          studentClass: user.profile?.studentClass || '',
          email: user.googleProfile?.email || user.email || '',
          photoUrl: user.googleProfile?.photoUrl || ''
        }
      }
    });
  } catch (error) {
    console.error('Error fetching student profile:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Update student profile (name & class)
router.put('/profile', authenticateToken, restrictTo('student'), async (req, res) => {
  try {
    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const rawClass = typeof req.body?.studentClass === 'string' ? req.body.studentClass.trim() : '';

    if (!rawName || rawName.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Please enter your full name (at least 2 characters).'
      });
    }
    if (rawName.length > 80) {
      return res.status(400).json({
        success: false,
        message: 'Name must be 80 characters or fewer.'
      });
    }
    if (rawClass.length > 40) {
      return res.status(400).json({
        success: false,
        message: 'Class must be 40 characters or fewer.'
      });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.profile = {
      name: rawName,
      studentClass: rawClass
    };
    await user.save();

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        profile: {
          name: user.profile.name,
          studentClass: user.profile.studentClass,
          email: user.googleProfile?.email || user.email || '',
          photoUrl: user.googleProfile?.photoUrl || ''
        }
      }
    });
  } catch (error) {
    console.error('Error updating student profile:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Test route (protected)
router.get('/test', authenticateToken, restrictTo('student', 'admin'), (req, res) => {
  res.json({ message: 'Progress routes working' });
});

// Update chapter progress
router.post('/progress/chapter', authenticateToken, restrictTo('student'), async (req, res) => {
  try {
    const { courseId, chapterId, timeSpent } = req.body;
    const userId = req.user.id;

    if (!courseId || !chapterId || typeof chapterId !== 'string') {
      return res.status(400).json({ success: false, message: 'Valid courseId and chapterId are required' });
    }

    const numericTime = Number(timeSpent) || 0;
    if (numericTime < 0 || numericTime > 600) {
      return res.status(400).json({ success: false, message: 'Invalid timeSpent value' });
    }

    // Run User and Course (slim chapter count projection) in parallel
    const [user, course] = await Promise.all([
      User.findById(userId).select('enrolledCourses'),
      Course.findById(courseId)
        .select('subjects.chapters._id chapters._id')
        .lean()
    ]);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const enrolledCourse = user.enrolledCourses.find(
      course => course.courseId.toString() === courseId
    );

    if (!enrolledCourse) {
      return res.status(403).json({ success: false, message: 'Course not enrolled' });
    }

    // Initialize progress if not exists
    if (!enrolledCourse.progress) {
      enrolledCourse.progress = {
        completedChapters: [],
        lastAccessedChapter: '',
        lastAccessedAt: new Date(),
        overallProgress: 0,
        timeSpent: 0
      };
    }

    // Update chapter completion
    if (!enrolledCourse.progress.completedChapters.includes(chapterId)) {
      enrolledCourse.progress.completedChapters.push(chapterId);
    }

    enrolledCourse.progress.lastAccessedChapter = chapterId;
    enrolledCourse.progress.lastAccessedAt = new Date();
    enrolledCourse.progress.timeSpent += numericTime;

    // Calculate overall progress using already-fetched slim course
    if (course) {
      let totalChapters = 0;
      if (course.subjects && course.subjects.length > 0) {
        // New structure: count chapters across all subjects
        totalChapters = course.subjects.reduce((total, subject) => {
          return total + (subject.chapters ? subject.chapters.length : 0);
        }, 0);
      } else if (course.chapters) {
        // Legacy structure
        totalChapters = course.chapters.length;
      }
      
      const completedChapters = enrolledCourse.progress.completedChapters.length;
      enrolledCourse.progress.overallProgress = totalChapters > 0 
        ? Math.min(100, Math.round((completedChapters / totalChapters) * 100))
        : 0;
    }

    await user.save();

    console.log('Progress updated successfully:', {
      courseId,
      chapterId,
      completedChapters: enrolledCourse.progress.completedChapters,
      overallProgress: enrolledCourse.progress.overallProgress
    });

    res.json({
      success: true,
      data: {
        progress: enrolledCourse.progress
      }
    });
  } catch (error) {
    console.error('Error updating chapter progress:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Save test results (server-side grading - client scores are never trusted)
router.post('/progress/test-result', authenticateToken, restrictTo('student'), async (req, res) => {
  try {
    const {
      courseId,
      chapterId,
      timeSpent,
      answers,
      tabSwitchCount = 0,
      copyAttemptCount = 0,
      autoSubmittedReason = '',
      violationLog = []
    } = req.body;
    const userId = req.user.id;

    if (!courseId || !chapterId || !Array.isArray(answers)) {
      return res.status(400).json({ success: false, message: 'Valid courseId, chapterId, and answers are required' });
    }

    // Run User and Course queries in parallel; keep Course lean
    // (User is loaded lean; testResult push uses an atomic conditional update to enforce maxAttempts safely)
    const [user, course] = await Promise.all([
      User.findById(userId)
        .select('enrolledCourses.courseId testResults.courseId testResults.chapterId testResults.score testResults.timeSpent testResults.completedAt')
        .lean(),
      Course.findById(courseId).lean()
    ]);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const isEnrolled = (user.enrolledCourses || []).some(
      c => c.courseId && c.courseId.toString() === courseId
    );
    if (!isEnrolled) {
      return res.status(403).json({ success: false, message: 'Course not enrolled' });
    }

    if (!course || course.isDeleted) {
      return res.status(404).json({ success: false, message: 'Course not found' });
    }
    if (course.expiresAt && course.expiresAt <= new Date()) {
      return res.status(410).json({ success: false, message: 'Course has expired' });
    }

    let chapter = null;
    let subjectTitle = '';
    if (Array.isArray(course.subjects)) {
      for (const subject of course.subjects) {
        const found = subject.chapters?.find(ch => ch._id && ch._id.toString() === chapterId.toString());
        if (found) {
          chapter = found;
          subjectTitle = subject.title || '';
          break;
        }
      }
    }

    if (!chapter || !Array.isArray(chapter.questions) || chapter.questions.length === 0) {
      return res.status(404).json({ success: false, message: 'Chapter or questions not found' });
    }

    const chapterIdStr = chapter._id.toString();
    const maxAttempts = Number(chapter.maxAttempts) > 0 ? Math.floor(Number(chapter.maxAttempts)) : 0;

    // Pre-check previous attempts before grading/saving
    const previousUserAttempts = (user.testResults || []).filter(
      (r) =>
        r.courseId &&
        r.chapterId &&
        r.courseId.toString() === courseId.toString() &&
        r.chapterId.toString() === chapterIdStr
    );

    if (maxAttempts > 0 && previousUserAttempts.length >= maxAttempts) {
      return res.status(403).json({
        success: false,
        code: 'MAX_ATTEMPTS_REACHED',
        message: `Maximum attempt limit reached (${maxAttempts}/${maxAttempts}). You cannot retake this mock test.`,
        maxAttempts,
        attemptsUsed: previousUserAttempts.length
      });
    }

    const clampedTimeSpent = Math.max(0, Math.min(86400, Math.round(Number(timeSpent) || 0)));
    const avgQuestionTime = chapter.questions.length > 0
      ? Math.round(clampedTimeSpent / chapter.questions.length)
      : 0;

    // Index submitted answers by questionId for safe lookup
    const submittedMap = new Map();
    for (const ans of answers) {
      if (ans && ans.questionId !== undefined) {
        submittedMap.set(ans.questionId.toString(), ans);
      }
    }

    let correctCount = 0;
    const gradedAnswers = [];
    const review = [];

    chapter.questions.forEach((question, index) => {
      const qId = question._id ? question._id.toString() : index.toString();
      const submitted = submittedMap.get(qId) || submittedMap.get(index.toString());

      let selectedIndex = -1;
      if (submitted) {
        if (typeof submitted.selectedOptionIndex === 'number' && Number.isInteger(submitted.selectedOptionIndex)) {
          selectedIndex = submitted.selectedOptionIndex;
        } else if (typeof submitted.selectedAnswer === 'string' && submitted.selectedAnswer !== '') {
          selectedIndex = question.options.indexOf(submitted.selectedAnswer);
        }
      }

      const isCorrect = selectedIndex === question.correctAnswer;
      if (isCorrect) correctCount++;

      const selectedAnswerText =
        selectedIndex >= 0 && selectedIndex < question.options.length
          ? question.options[selectedIndex]
          : 'Unanswered';

      gradedAnswers.push({
        questionId: qId,
        selectedAnswer: selectedAnswerText,
        isCorrect,
        timeSpent: avgQuestionTime
      });

      review.push({
        questionId: qId,
        selectedOptionIndex: selectedIndex >= 0 ? selectedIndex : null,
        correctAnswer: question.correctAnswer,
        isCorrect,
        explanation: question.explanation || ''
      });
    });

    const totalQuestions = chapter.questions.length;
    const score = Math.round((correctCount / totalQuestions) * 100);

    // Sanitize anti-cheat telemetry before saving
    const safeTabSwitches = Math.max(0, Math.min(100, Math.floor(Number(tabSwitchCount) || 0)));
    const safeCopyAttempts = Math.max(0, Math.min(100, Math.floor(Number(copyAttemptCount) || 0)));
    const allowedAutoReasons = new Set(['', 'time_up', 'tab_switch_limit']);
    const safeAutoReason = allowedAutoReasons.has(autoSubmittedReason) ? autoSubmittedReason : '';
    const allowedLogTypes = new Set(['tab_switch', 'copy_attempt', 'fullscreen_exit']);
    const safeViolationLog = Array.isArray(violationLog)
      ? violationLog
          .filter((entry) => entry && allowedLogTypes.has(entry.type))
          .slice(0, 20)
          .map((entry) => ({
            type: entry.type,
            at: entry.at && !Number.isNaN(new Date(entry.at).getTime()) ? new Date(entry.at) : new Date(),
            awaySeconds: Math.max(0, Math.min(86400, Math.round(Number(entry.awaySeconds) || 0)))
          }))
      : [];

    const previousBestAttempt = getBestAttempt(previousUserAttempts);
    const previousBestScore = previousBestAttempt ? previousBestAttempt.score : null;
    const attemptNumber = previousUserAttempts.length + 1;

    const testResult = {
      courseId,
      chapterId: chapterIdStr,
      courseTitle: course.title || '',
      subjectTitle,
      chapterTitle: chapter.title || '',
      attemptNumber,
      score,
      totalQuestions,
      correctAnswers: correctCount,
      timeSpent: clampedTimeSpent,
      tabSwitchCount: safeTabSwitches,
      copyAttemptCount: safeCopyAttempts,
      autoSubmittedReason: safeAutoReason,
      violationLog: safeViolationLog,
      answers: gradedAnswers,
      completedAt: new Date()
    };

    // Atomic conditional push so concurrent submissions cannot bypass maxAttempts
    const courseObjectId = mongoose.Types.ObjectId.isValid(courseId)
      ? new mongoose.Types.ObjectId(courseId)
      : courseId;
    const updateFilter = { _id: userId };
    if (maxAttempts > 0) {
      updateFilter.$expr = {
        $lt: [
          {
            $size: {
              $filter: {
                input: { $ifNull: ['$testResults', []] },
                as: 'tr',
                cond: {
                  $and: [
                    { $eq: ['$$tr.courseId', courseObjectId] },
                    { $eq: ['$$tr.chapterId', chapterIdStr] }
                  ]
                }
              }
            }
          },
          maxAttempts
        ]
      };
    }

    const updatedUser = await User.findOneAndUpdate(
      updateFilter,
      { $push: { testResults: testResult } },
      { new: false, projection: { _id: 1 } }
    ).lean();

    if (!updatedUser) {
      return res.status(403).json({
        success: false,
        code: 'MAX_ATTEMPTS_REACHED',
        message: `Maximum attempt limit reached (${maxAttempts}/${maxAttempts}). You cannot retake this mock test.`,
        maxAttempts,
        attemptsUsed: maxAttempts
      });
    }

    // Compute authoritative ranking ONCE after saving
    const ranking = await computeChapterRanking(courseId, chapterIdStr, userId);

    const improvement = {
      isFirstAttempt: attemptNumber === 1,
      previousBestScore,
      previousRank: null,
      scoreImproved:
        previousBestScore !== null && score > previousBestScore,
      rankImproved: false,
      newBestScore:
        previousBestScore === null || score > previousBestScore
    };

    res.json({
      success: true,
      data: {
        testResult,
        review,
        ranking: {
          ...ranking,
          maxAttempts,
          attemptsRemaining: maxAttempts > 0 ? Math.max(0, maxAttempts - ranking.attemptsCount) : null
        },
        improvement,
        organization: ORGANIZATION_NAME
      }
    });
  } catch (error) {
    console.error('Error saving test result:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Get enrolled-student ranking, leaderboard, and attempt history for a chapter mock test
router.get('/mocktest/ranking/:courseId/:chapterId', authenticateToken, restrictTo('student'), async (req, res) => {
  try {
    const { courseId, chapterId } = req.params;
    const userId = req.user.id;

    const [user, course, ranking] = await Promise.all([
      User.findById(userId).select('enrolledCourses.courseId').lean(),
      Course.findById(courseId)
        .select('isDeleted status subjects.chapters._id subjects.chapters.maxAttempts')
        .lean(),
      computeChapterRanking(courseId, chapterId, userId)
    ]);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const isEnrolled = (user.enrolledCourses || []).some(
      (c) => c.courseId && c.courseId.toString() === courseId
    );
    if (!isEnrolled) {
      return res.status(403).json({ success: false, message: 'Course not enrolled' });
    }

    if (!course || course.isDeleted || course.status === 'deleted') {
      return res.status(410).json({ success: false, message: 'Course has been removed' });
    }

    let maxAttempts = 0;
    for (const subj of course.subjects || []) {
      const ch = (subj.chapters || []).find(
        (c) => c._id && c._id.toString() === chapterId.toString()
      );
      if (ch) {
        maxAttempts = Number(ch.maxAttempts) > 0 ? Math.floor(Number(ch.maxAttempts)) : 0;
        break;
      }
    }

    res.json({
      success: true,
      data: {
        ranking: {
          ...ranking,
          maxAttempts,
          attemptsRemaining: maxAttempts > 0 ? Math.max(0, maxAttempts - ranking.attemptsCount) : null
        },
        organization: ORGANIZATION_NAME
      }
    });
  } catch (error) {
    console.error('Error fetching chapter ranking:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Get server-verified certificate metadata for a completed chapter mock test
router.get('/mocktest/certificate/:courseId/:chapterId', authenticateToken, restrictTo('student'), async (req, res) => {
  try {
    const { courseId, chapterId } = req.params;
    const userId = req.user.id;

    const [user, course, ranking] = await Promise.all([
      User.findById(userId).select('profile googleProfile.name username enrolledCourses.courseId').lean(),
      Course.findById(courseId).select('title isDeleted status subjects.title subjects.chapters._id subjects.chapters.title').lean(),
      computeChapterRanking(courseId, chapterId, userId)
    ]);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const isEnrolled = (user.enrolledCourses || []).some(
      (c) => c.courseId && c.courseId.toString() === courseId
    );
    if (!isEnrolled) {
      return res.status(403).json({ success: false, message: 'Course not enrolled' });
    }

    if (!course || course.isDeleted || course.status === 'deleted') {
      return res.status(410).json({ success: false, message: 'Course has been removed' });
    }

    let chapter = null;
    let subjectTitle = '';
    if (Array.isArray(course.subjects)) {
      for (const subject of course.subjects) {
        const found = subject.chapters?.find(
          (ch) => ch._id && ch._id.toString() === chapterId.toString()
        );
        if (found) {
          chapter = found;
          subjectTitle = subject.title || '';
          break;
        }
      }
    }

    if (!chapter) {
      return res.status(404).json({ success: false, message: 'Chapter not found' });
    }

    if (!ranking.bestAttempt) {
      return res.status(400).json({
        success: false,
        message: 'Complete at least one mock test attempt to generate a certificate'
      });
    }

    const certificateId = `LC-${courseId.toString().slice(-4)}-${chapterId
      .toString()
      .slice(-4)}-${userId.toString().slice(-6)}`.toUpperCase();

    res.json({
      success: true,
      data: {
        certificate: {
          certificateId,
          organization: ORGANIZATION_NAME,
          certificateType: ranking.bestScore >= 60 ? 'achievement' : 'participation',
          studentName: user.profile?.name || user.googleProfile?.name || user.username || 'Student',
          studentClass: user.profile?.studentClass || '',
          courseTitle: course.title,
          subjectTitle,
          chapterTitle: chapter.title,
          bestScore: ranking.bestScore,
          correctAnswers: ranking.bestAttempt.correctAnswers,
          totalQuestions: ranking.bestAttempt.totalQuestions,
          rank: ranking.rank,
          totalParticipants: ranking.totalParticipants,
          totalEnrolled: ranking.totalEnrolled,
          attemptsCount: ranking.attemptsCount,
          issuedAt: ranking.bestAttempt.completedAt || new Date()
        }
      }
    });
  } catch (error) {
    console.error('Error generating certificate data:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Get user progress for a course
router.get('/progress/:courseId', authenticateToken, restrictTo('student'), async (req, res) => {
  try {
    const { courseId } = req.params;
    const userId = req.user.id;

    const [user, course] = await Promise.all([
      User.findById(userId)
        .select('enrolledCourses testResults._id testResults.courseId testResults.chapterId testResults.score testResults.totalQuestions testResults.correctAnswers testResults.timeSpent testResults.completedAt testResults.attemptNumber')
        .lean(),
      Course.findById(courseId).select('isDeleted status').lean()
    ]);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const enrolledCourse = (user.enrolledCourses || []).find(
      c => c.courseId && c.courseId.toString() === courseId
    );

    if (!enrolledCourse) {
      return res.status(404).json({ success: false, message: 'Course not enrolled' });
    }

    if (!course || course.isDeleted === true || course.status === 'deleted') {
      return res.status(410).json({ success: false, message: 'Course has been removed' });
    }

    // Get test results for this course
    const testResults = (user.testResults || []).filter(
      result => result.courseId && result.courseId.toString() === courseId
    );

    res.json({
      success: true,
      data: {
        progress: enrolledCourse.progress || {
          completedChapters: [],
          lastAccessedChapter: '',
          lastAccessedAt: null,
          overallProgress: 0,
          timeSpent: 0
        },
        testResults
      }
    });
  } catch (error) {
    console.error('Error fetching progress:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Reset course progress
router.post('/reset/:courseId', authenticateToken, restrictTo('student'), async (req, res) => {
  try {
    const { courseId } = req.params;
    const userId = req.user.id;
    
    console.log('Reset progress request:', { userId, courseId });

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const enrolledCourse = user.enrolledCourses.find(
      course => course.courseId.toString() === courseId
    );

    if (!enrolledCourse) {
      return res.status(404).json({ success: false, message: 'Course not enrolled' });
    }

    // Reset progress
    enrolledCourse.progress = {
      completedChapters: [],
      lastAccessedChapter: '',
      lastAccessedAt: new Date(),
      overallProgress: 0,
      timeSpent: 0
    };

    // Remove test results for this course
    user.testResults = user.testResults.filter(
      result => result.courseId.toString() !== courseId
    );

    await user.save();

    res.json({
      success: true,
      message: 'Course progress reset successfully',
      data: {
        progress: enrolledCourse.progress
      }
    });
  } catch (error) {
    console.error('Error resetting progress:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Get analytics dashboard data
router.get('/analytics', authenticateToken, restrictTo('student'), async (req, res) => {
  try {
    const userId = req.user.id;
    const { timeRange = 'all' } = req.query;
    const user = await User.findById(userId)
      .select(
        'enrolledCourses testResults._id testResults.courseId testResults.chapterId testResults.score testResults.totalQuestions testResults.correctAnswers testResults.timeSpent testResults.completedAt testResults.attemptNumber'
      )
      .populate({
        path: 'enrolledCourses.courseId',
        select: 'title isDeleted status expiresAt'
      })
      .lean();
    
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Calculate date range
    let dateFilter = new Date(0); // Default: all time
    const now = new Date();
    
    if (timeRange === 'week') {
      dateFilter = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (timeRange === 'month') {
      dateFilter = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    }

    // Filter test results by time range
    const filteredTests = user.testResults.filter(
      test => test.completedAt >= dateFilter
    );

    // Calculate analytics (exclude deleted courses completely)
    const activeCourses = user.enrolledCourses.filter(
      enrollment =>
        enrollment.courseId &&
        enrollment.courseId._id &&
        enrollment.courseId.isDeleted !== true &&
        enrollment.courseId.status !== 'deleted'
    );
    const activeCourseIds = new Set(activeCourses.map(e => e.courseId._id.toString()));
    const totalCourses = activeCourses.length;
    const completedCourses = activeCourses.filter(
      course => course.progress && course.progress.overallProgress === 100
    ).length;

    const visibleFilteredTests = filteredTests.filter(
      test => test.courseId && activeCourseIds.has(test.courseId.toString())
    );
    const totalTestsTaken = visibleFilteredTests.length;
    const averageScore = totalTestsTaken > 0 
      ? Math.round(visibleFilteredTests.reduce((sum, test) => sum + test.score, 0) / totalTestsTaken)
      : 0;

    const totalTimeSpent = activeCourses
      .reduce((total, course) => total + (course.progress?.timeSpent || 0), 0);

    // Recent activity (last 7 days, active courses only)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    const recentTests = user.testResults.filter(
      test =>
        test.completedAt >= sevenDaysAgo &&
        test.courseId &&
        activeCourseIds.has(test.courseId.toString())
    ).length;

    // Performance by course (active/non-deleted courses only, filtered by time range)
    const coursePerformance = activeCourses.map(enrollment => {
      const courseTests = visibleFilteredTests.filter(
        test => test.courseId.toString() === enrollment.courseId._id.toString()
      );
      
      const avgScore = courseTests.length > 0
        ? Math.round(courseTests.reduce((sum, test) => sum + test.score, 0) / courseTests.length)
        : 0;

      // Determine course status
      let courseStatus = 'active';
      if (enrollment.courseId.expiresAt && enrollment.courseId.expiresAt <= new Date()) {
        courseStatus = 'expired';
      }

      return {
        courseId: enrollment.courseId._id,
        courseName: enrollment.courseId.title,
        courseStatus,
        progress: Math.min(100, enrollment.progress?.overallProgress || 0),
        testsCompleted: courseTests.length,
        averageScore: avgScore,
        timeSpent: enrollment.progress?.timeSpent || 0
      };
    });

    res.json({
      success: true,
      data: {
        overview: {
          totalCourses,
          completedCourses,
          totalTestsTaken,
          averageScore,
          totalTimeSpent,
          recentTests
        },
        coursePerformance
      }
    });
  } catch (error) {
    console.error('Error fetching analytics:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;