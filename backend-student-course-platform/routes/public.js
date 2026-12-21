const express = require('express');
const courseService = require('../services/courseService');
const { sanitizeCourseForPublic } = require('../utils/courseSanitizer');

const router = express.Router();

// Get public courses for homepage
router.get('/courses', async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 6));
    const skip = (page - 1) * limit;
    
    // Exclude deleted and expired courses for public access
    const filter = {
      isDeleted: { $ne: true },
      status: { $nin: ['deleted', 'expired'] }
    };
    const [courses, totalCourses] = await Promise.all([
      courseService.getCoursesWithPagination(filter, { createdAt: -1 }, skip, limit),
      courseService.getCourseCount(filter)
    ]);
    
    // Strip paid PDF URLs and mock test questions/answers
    const sanitizedCourses = courses.map(sanitizeCourseForPublic);
    
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.json({
      status: 'success',
      results: sanitizedCourses.length,
      totalCourses,
      data: { courses: sanitizedCourses }
    });
  } catch (error) {
    console.error('Error in public courses:', error);
    next(error);
  }
});

module.exports = router;