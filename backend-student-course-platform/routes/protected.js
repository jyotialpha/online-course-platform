const express = require('express');
const { authenticateToken, restrictTo } = require('../middleware/auth');
const courseService = require('../services/courseService');
const courseRepository = require('../repositories/courseRepository');
const User = require('../models/User');
const axios = require('axios');
const {
  sanitizeCourseForPublic,
  sanitizeCourseForEnrolledStudent,
  sanitizeChapterForEnrolledStudent,
  isAllowedS3Url
} = require('../utils/courseSanitizer');
const router = express.Router();

router.get('/admin', authenticateToken, restrictTo('admin'), (req, res) => {
  res.json({ message: 'Welcome Admin',
    user: {
      id: req.user.id,
      username: req.user.username,
      role: req.user.role
    }
   });
});

router.get('/student', authenticateToken, restrictTo('student', 'admin'), (req, res) => {
  res.json({ message: 'Welcome Student' });
});

// Get all courses for students
router.get('/protected/student/courses', authenticateToken, restrictTo('student'), async (req, res, next) => {
  try {
    const filter = {
      isDeleted: { $ne: true },
      status: { $ne: 'expired' }
    };
    const courses = await courseService.getCoursesWithPagination(filter, { createdAt: -1 }, 0, 50);
    const sanitizedCourses = courses.map(sanitizeCourseForPublic);
    
    res.json({
      status: 'success',
      data: { courses: sanitizedCourses }
    });
  } catch (error) {
    console.error('Error in student courses:', error);
    next(error);
  }
});

// Enroll in a course
router.post('/protected/student/enroll/:courseId', authenticateToken, restrictTo('student'), async (req, res, next) => {
  try {
    const { courseId } = req.params;
    const userId = req.user.id;
    
    // Find user by ID or email
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Check if already enrolled
    const alreadyEnrolled = user.enrolledCourses.some(enrollment => 
      enrollment.courseId.toString() === courseId
    );
    
    if (alreadyEnrolled) {
      return res.status(400).json({ message: 'Already enrolled in this course' });
    }
    
    // Verify course exists and is active
    const course = await courseService.getCourse(courseId);
    if (!course) {
      return res.status(404).json({ message: 'Course not found' });
    }
    if (course.isDeleted || course.status === 'deleted') {
      return res.status(410).json({ message: 'This course has been removed' });
    }
    if (course.status === 'expired' || (course.expiresAt && course.expiresAt <= new Date())) {
      return res.status(410).json({ message: 'This course has expired' });
    }
    
    // Check if course is paid
    if (!course.isFree && course.price > 0) {
      return res.status(400).json({ 
        message: 'This is a paid course. Payment required to enroll.',
        requiresPayment: true,
        price: course.price
      });
    }
    
    // Add enrollment for free courses
    user.enrolledCourses.push({
      courseId: courseId,
      enrolledAt: new Date(),
      status: 'enrolled',
      amount: 0
    });
    
    await user.save();
    
    res.json({
      status: 'success',
      message: 'Successfully enrolled in course',
      data: {
        courseId,
        courseName: course.title,
        enrolledAt: new Date()
      }
    });
  } catch (error) {
    next(error);
  }
});

// Get enrolled courses
router.get('/protected/student/my-courses', authenticateToken, restrictTo('student'), async (req, res, next) => {
  try {
    const userId = req.user.id;
    console.log('Fetching my-courses for user:', userId);
    
    const user = await User.findById(userId).populate('enrolledCourses.courseId');
    
    if (!user) {
      console.log('User not found:', userId);
      return res.status(404).json({ message: 'User not found' });
    }
    
    console.log('User found, enrolled courses count:', user.enrolledCourses.length);
    
    // Format enrolled courses with enrollment details, handle deleted/expired courses
    const enrolledCourses = user.enrolledCourses
      .map(enrollment => {
        try {
          if (!enrollment.courseId || !enrollment.courseId._id) {
            return {
              _id: 'deleted',
              title: 'Course Deleted',
              description: 'This course has been removed by the administrator',
              status: 'deleted',
              enrollmentDetails: {
                enrolledAt: enrollment.enrolledAt,
                status: 'deleted',
                amount: enrollment.amount
              }
            };
          }
          
          const course = sanitizeCourseForPublic(enrollment.courseId);
          
          // Check if course is expired
          if (course.expiresAt && course.expiresAt <= new Date()) {
            course.status = 'expired';
          }
          
          return {
            ...course,
            enrollmentDetails: {
              enrolledAt: enrollment.enrolledAt,
              status: course.isDeleted ? 'deleted' : (course.status || enrollment.status),
              amount: enrollment.amount
            }
          };
        } catch (mapError) {
          console.error('Error mapping enrollment:', enrollment._id, mapError);
          return {
            _id: 'error',
            title: 'Course Unavailable',
            description: 'Unable to load course information',
            status: 'error',
            enrollmentDetails: {
              enrolledAt: enrollment.enrolledAt,
              status: 'error',
              amount: enrollment.amount
            }
          };
        }
      });
    
    console.log('Processed enrolled courses count:', enrolledCourses.length);
    
    res.json({
      status: 'success',
      data: { 
        courses: enrolledCourses,
        totalEnrolled: enrolledCourses.length
      }
    });
  } catch (error) {
    console.error('Error in my-courses route:', error);
    res.status(500).json({ 
      status: 'error',
      message: 'Failed to fetch enrolled courses'
    });
  }
});

// Get specific enrolled course for learning
router.get('/protected/student/course/:courseId', authenticateToken, restrictTo('student'), async (req, res, next) => {
  try {
    const { courseId } = req.params;
    const userId = req.user.id;
    
    // Check if user is enrolled
    const user = await User.findById(userId).select('enrolledCourses');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    const isEnrolled = user.enrolledCourses.some(enrollment => 
      enrollment.courseId.toString() === courseId
    );
    
    if (!isEnrolled) {
      return res.status(403).json({ message: 'Not enrolled in this course' });
    }
    
    try {
      const course = await courseRepository.getByIdForStudent(courseId);
      
      res.json({
        status: 'success',
        data: { course: sanitizeCourseForEnrolledStudent(course) }
      });
    } catch (courseError) {
      if (courseError.message === 'COURSE_DELETED') {
        return res.status(410).json({
          status: 'error',
          code: 'COURSE_DELETED',
          message: 'This course has been removed by the administrator'
        });
      }
      
      if (courseError.message === 'COURSE_EXPIRED') {
        return res.status(410).json({
          status: 'error',
          code: 'COURSE_EXPIRED', 
          message: 'This course has expired. Access is no longer available.'
        });
      }
      
      throw courseError;
    }
  } catch (error) {
    next(error);
  }
});

// Get chapter content (sanitized - no direct S3 URL or answer keys)
router.get('/protected/student/course/:courseId/chapter/:chapterIndex', authenticateToken, restrictTo('student'), async (req, res, next) => {
  try {
    const { courseId, chapterIndex } = req.params;
    const userId = req.user.id;
    
    // Check enrollment
    const user = await User.findById(userId).select('enrolledCourses');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    const isEnrolled = user.enrolledCourses.some(enrollment => 
      enrollment.courseId.toString() === courseId
    );
    
    if (!isEnrolled) {
      return res.status(403).json({ message: 'Not enrolled in this course' });
    }
    
    // Get course and chapter
    const course = await courseRepository.getByIdForStudent(courseId);
    const idx = parseInt(chapterIndex, 10);
    if (Number.isNaN(idx) || idx < 0) {
      return res.status(400).json({ message: 'Invalid chapter index' });
    }

    let chapter = null;
    let totalChapters = 0;
    if (Array.isArray(course.subjects) && course.subjects.length > 0) {
      let flatIndex = idx;
      for (const subject of course.subjects) {
        const len = subject.chapters?.length || 0;
        totalChapters += len;
        if (!chapter && flatIndex < len) {
          chapter = subject.chapters[flatIndex];
        }
        flatIndex -= len;
      }
    } else if (Array.isArray(course.chapters)) {
      totalChapters = course.chapters.length;
      chapter = course.chapters[idx];
    }
    
    if (!chapter) {
      return res.status(404).json({ message: 'Chapter not found' });
    }
    
    res.json({
      status: 'success',
      data: { 
        chapter: sanitizeChapterForEnrolledStudent(chapter),
        courseTitle: course.title,
        chapterIndex: idx,
        totalChapters
      }
    });
  } catch (error) {
    if (error.message === 'COURSE_DELETED') {
      return res.status(410).json({ message: 'Course has been removed' });
    }
    if (error.message === 'COURSE_EXPIRED') {
      return res.status(410).json({ message: 'Course has expired' });
    }
    next(error);
  }
});

const streamProtectedPdf = async (req, res, next, resolveChapter) => {
  try {
    const { courseId } = req.params;
    const userId = req.user.id;

    if (req.user.role !== 'admin') {
      const user = await User.findById(userId).select('enrolledCourses').lean();
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
      const isEnrolled = user.enrolledCourses.some(enrollment =>
        enrollment.courseId.toString() === courseId
      );
      if (!isEnrolled) {
        return res.status(403).json({ message: 'Not enrolled in this course' });
      }
    }

    let course;
    try {
      course = await courseRepository.getByIdForStudent(courseId);
    } catch (courseError) {
      if (courseError.message === 'COURSE_DELETED') {
        return res.status(410).json({ message: 'Course has been removed' });
      }
      if (courseError.message === 'COURSE_EXPIRED') {
        return res.status(410).json({ message: 'Course has expired' });
      }
      throw courseError;
    }

    const chapter = resolveChapter(course);
    if (!chapter || !chapter.pdf) {
      return res.status(404).json({ message: 'PDF not found' });
    }

    // SSRF guard: only proxy PDFs hosted in the configured S3 bucket
    if (!isAllowedS3Url(chapter.pdf)) {
      return res.status(403).json({ message: 'PDF source is not allowed' });
    }

    const response = await axios({
      method: 'GET',
      url: chapter.pdf,
      responseType: 'stream',
      timeout: 30000
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'inline; filename="protected.pdf"');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

    response.data.on('error', (streamErr) => {
      console.error('PDF stream error:', streamErr.message);
      if (!res.headersSent) {
        res.status(502).json({ message: 'Failed to stream PDF' });
      } else {
        res.end();
      }
    });

    response.data.pipe(res);
  } catch (error) {
    console.error('PDF viewer error:', error.message);
    next(error);
  }
};

// Protected PDF viewer endpoint (Authorization header or cookie only; no ?token= query param)
router.get(
  '/protected/pdf-viewer/:courseId/:subjectIndex/:chapterIndex',
  authenticateToken,
  restrictTo('student', 'admin'),
  (req, res, next) => {
    const subjectIdx = parseInt(req.params.subjectIndex, 10);
    const chapterIdx = parseInt(req.params.chapterIndex, 10);
    if (Number.isNaN(subjectIdx) || Number.isNaN(chapterIdx) || subjectIdx < 0 || chapterIdx < 0) {
      return res.status(400).json({ message: 'Invalid subject or chapter index' });
    }
    return streamProtectedPdf(
      req,
      res,
      next,
      (course) => course.subjects?.[subjectIdx]?.chapters?.[chapterIdx]
    );
  }
);

// Legacy PDF viewer endpoint for backward compatibility
router.get(
  '/protected/pdf-viewer/:courseId/:chapterIndex',
  authenticateToken,
  restrictTo('student', 'admin'),
  (req, res, next) => {
    const chapterIdx = parseInt(req.params.chapterIndex, 10);
    if (Number.isNaN(chapterIdx) || chapterIdx < 0) {
      return res.status(400).json({ message: 'Invalid chapter index' });
    }
    return streamProtectedPdf(req, res, next, (course) => {
      if (Array.isArray(course.subjects) && course.subjects.length > 0) {
        let flatIndex = chapterIdx;
        for (const subject of course.subjects) {
          const len = subject.chapters?.length || 0;
          if (flatIndex < len) {
            return subject.chapters[flatIndex];
          }
          flatIndex -= len;
        }
        return null;
      }
      return course.chapters?.[chapterIdx] || null;
    });
  }
);

module.exports = router;