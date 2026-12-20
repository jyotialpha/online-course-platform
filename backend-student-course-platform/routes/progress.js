const express = require('express');
const User = require('../models/User');
const Course = require('../models/Course');
const { authenticateToken, restrictTo } = require('../middleware/auth');

const router = express.Router();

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

    const user = await User.findById(userId);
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

    // Calculate overall progress
    const course = await Course.findById(courseId);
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
    const { courseId, chapterId, timeSpent, answers } = req.body;
    const userId = req.user.id;

    if (!courseId || !chapterId || !Array.isArray(answers)) {
      return res.status(400).json({ success: false, message: 'Valid courseId, chapterId, and answers are required' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const isEnrolled = user.enrolledCourses.some(
      course => course.courseId.toString() === courseId
    );
    if (!isEnrolled) {
      return res.status(403).json({ success: false, message: 'Course not enrolled' });
    }

    const course = await Course.findById(courseId);
    if (!course || course.isDeleted) {
      return res.status(404).json({ success: false, message: 'Course not found' });
    }
    if (course.expiresAt && course.expiresAt <= new Date()) {
      return res.status(410).json({ success: false, message: 'Course has expired' });
    }

    let chapter = null;
    if (Array.isArray(course.subjects)) {
      for (const subject of course.subjects) {
        const found = subject.chapters?.find(ch => ch._id && ch._id.toString() === chapterId.toString());
        if (found) {
          chapter = found;
          break;
        }
      }
    }

    if (!chapter || !Array.isArray(chapter.questions) || chapter.questions.length === 0) {
      return res.status(404).json({ success: false, message: 'Chapter or questions not found' });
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

    const testResult = {
      courseId,
      chapterId: chapter._id.toString(),
      score,
      totalQuestions,
      correctAnswers: correctCount,
      timeSpent: clampedTimeSpent,
      answers: gradedAnswers,
      completedAt: new Date()
    };

    user.testResults.push(testResult);
    await user.save();

    res.json({
      success: true,
      data: {
        testResult,
        review
      }
    });
  } catch (error) {
    console.error('Error saving test result:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Get user progress for a course
router.get('/progress/:courseId', authenticateToken, restrictTo('student'), async (req, res) => {
  try {
    const { courseId } = req.params;
    const userId = req.user.id;

    const user = await User.findById(userId).populate('enrolledCourses.courseId');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const enrolledCourse = user.enrolledCourses.find(
      course => course.courseId && course.courseId._id && course.courseId._id.toString() === courseId
    );

    if (!enrolledCourse) {
      return res.status(404).json({ success: false, message: 'Course not enrolled' });
    }

    // Get test results for this course
    const testResults = user.testResults.filter(
      result => result.courseId.toString() === courseId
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
    const user = await User.findById(userId).populate('enrolledCourses.courseId');
    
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

    // Calculate analytics (exclude deleted courses from active counts)
    const activeCourses = user.enrolledCourses.filter(
      course => course.courseId && !course.courseId.isDeleted
    );
    const totalCourses = activeCourses.length;
    const completedCourses = activeCourses.filter(
      course => course.progress && course.progress.overallProgress === 100
    ).length;

    const totalTestsTaken = filteredTests.length;
    const averageScore = totalTestsTaken > 0 
      ? Math.round(filteredTests.reduce((sum, test) => sum + test.score, 0) / totalTestsTaken)
      : 0;

    const totalTimeSpent = user.enrolledCourses
      .filter(course => course.courseId)
      .reduce((total, course) => total + (course.progress?.timeSpent || 0), 0);

    // Recent activity (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    const recentTests = user.testResults.filter(
      test => test.completedAt >= sevenDaysAgo
    ).length;

    // Performance by course (filtered by time range)
    const coursePerformance = user.enrolledCourses
      .map(enrollment => {
        // Handle deleted courses
        if (!enrollment.courseId || !enrollment.courseId._id) {
          return {
            courseId: 'deleted',
            courseName: 'Course Deleted',
            courseStatus: 'deleted',
            progress: enrollment.progress?.overallProgress || 0,
            testsCompleted: 0,
            averageScore: 0,
            timeSpent: enrollment.progress?.timeSpent || 0
          };
        }
        
        const courseTests = filteredTests.filter(
          test => test.courseId.toString() === enrollment.courseId._id.toString()
        );
        
        const avgScore = courseTests.length > 0
          ? Math.round(courseTests.reduce((sum, test) => sum + test.score, 0) / courseTests.length)
          : 0;

        // Determine course status
        let courseStatus = 'active';
        if (enrollment.courseId.isDeleted) {
          courseStatus = 'deleted';
        } else if (enrollment.courseId.expiresAt && enrollment.courseId.expiresAt <= new Date()) {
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