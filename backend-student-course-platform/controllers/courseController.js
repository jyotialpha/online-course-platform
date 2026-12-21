const courseService = require('../services/courseService');

class CourseController {
  async createCourse(req, res, next) {
    try {
      const course = await courseService.createCourse(req.body);
      res.status(201).json({
        status: 'success',
        data: { course }
      });
    } catch (error) {
      next(error);
    }
  }

  async updateCourse(req, res, next) {
    try {
      const course = await courseService.updateCourse(req.params.courseId, req.body);
      res.json({
        status: 'success',
        data: { course }
      });
    } catch (error) {
      next(error);
    }
  }

  async deleteCourse(req, res, next) {
    try {
      const deletedCourse = await courseService.deleteCourseWithFiles(req.params.courseId);
      res.json({
        status: 'success',
        message: `Course "${deletedCourse.title}" has been deleted successfully`,
        data: { 
          courseId: deletedCourse._id,
          title: deletedCourse.title,
          deletedAt: new Date()
        }
      });
    } catch (error) {
      next(error);
    }
  }

  async getCourse(req, res, next) {
    try {
      const course = await courseService.getCourse(req.params.courseId);
      res.json({
        status: 'success',
        data: { course }
      });
    } catch (error) {
      next(error);
    }
  }

  async getAllCourses(req, res, next) {
    try {
      // console.log('Getting all courses...');
      
      // Extract pagination and search parameters
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
      const search = req.query.search || '';
      const sortBy = req.query.sortBy || 'createdAt';
      const sortOrder = req.query.sortOrder || 'desc';
      
      // Calculate skip value for pagination
      const skip = (page - 1) * limit;
      
      // Build search filter
      let filter = {};
      if (search) {
        const escaped = String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        filter = {
          $or: [
            { title: { $regex: escaped, $options: 'i' } },
            { description: { $regex: escaped, $options: 'i' } }
          ]
        };
      }
      
      // Build sort object
      const sort = {};
      sort[sortBy] = sortOrder === 'asc' ? 1 : -1;
      
      // Run all 4 independent DB queries in parallel
      const [totalCourses, courses, totalChapters, totalQuestions] = await Promise.all([
        courseService.getCourseCount(filter),
        courseService.getCoursesWithPagination(filter, sort, skip, limit),
        courseService.getTotalChapters(filter),
        courseService.getTotalQuestions(filter)
      ]);
      
      // console.log('Courses found:', courses.length);
      // console.log('Total courses:', totalCourses);
      // console.log('Total chapters:', totalChapters);
      // console.log('Total questions:', totalQuestions);
      
      // Calculate pagination info
      const totalPages = Math.ceil(totalCourses / limit);
      const hasNextPage = page < totalPages;
      const hasPrevPage = page > 1;
      
      res.json({
        status: 'success',
        results: courses.length,
        pagination: {
          currentPage: page,
          totalPages,
          totalCourses,
          limit,
          hasNextPage,
          hasPrevPage,
          totalChapters,
          totalQuestions
        },
        data: { courses }
      });
    } catch (error) {
      // console.error('Error in getAllCourses:', error);
      next(error);
    }
  }
}

module.exports = new CourseController();
