const express = require('express');
const { authenticateToken, restrictTo } = require('../middleware/auth');
const courseController = require('../controllers/courseController');
const studentController = require('../controllers/studentController');
const Course = require('../models/Course');

const router = express.Router();

// Test endpoint (admin only)
router.get('/test', authenticateToken, restrictTo('admin'), (req, res) => {
  res.json({ message: 'Admin routes are working!' });
});

// Database status endpoint (admin only)
router.get('/db-status', authenticateToken, restrictTo('admin'), async (req, res) => {
  try {
    const courseCount = await Course.countDocuments();
    res.json({ 
      message: 'Database connection working',
      courseCount,
      hasCourses: courseCount > 0
    });
  } catch (error) {
    console.error('DB status error:', error);
    res.status(500).json({ 
      message: 'Database error'
    });
  }
});

// Admin routes
router.post('/courses', 
  authenticateToken, 
  restrictTo('admin'), 
  courseController.createCourse
);

router.get('/courses', 
  authenticateToken, 
  restrictTo('admin'), 
  courseController.getAllCourses
);

// Individual course routes
router.get('/courses/:courseId', 
  authenticateToken, 
  restrictTo('admin'), 
  courseController.getCourse
);

router.get('/courses/:courseId/students', 
  authenticateToken, 
  restrictTo('admin'), 
  studentController.getCourseStudents
);

router.put('/courses/:courseId', 
  authenticateToken, 
  restrictTo('admin'), 
  courseController.updateCourse
);

router.delete('/courses/:courseId', 
  authenticateToken, 
  restrictTo('admin'), 
  courseController.deleteCourse
);

// Student management routes
router.get('/students', 
  authenticateToken, 
  restrictTo('admin'), 
  studentController.getAllStudents
);

router.get('/students/:studentId', 
  authenticateToken, 
  restrictTo('admin'), 
  studentController.getStudentById
);

router.get('/payment-analytics', 
  authenticateToken, 
  restrictTo('admin'), 
  studentController.getPaymentAnalytics
);

module.exports = router;
