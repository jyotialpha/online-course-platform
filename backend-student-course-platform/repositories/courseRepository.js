const Course = require('../models/Course');

class CourseRepository {
  async create(courseData) {
    try {
      const course = new Course(courseData);
      return await course.save();
    } catch (error) {
      throw new Error(`Error creating course: ${error.message}`);
    }
  }

  async update(courseId, updateData) {
    try {
      const course = await Course.findByIdAndUpdate(courseId, updateData, { new: true });
      if (!course) throw new Error('Course not found');
      return course;
    } catch (error) {
      throw new Error(`Error updating course: ${error.message}`);
    }
  }

  async delete(courseId) {
    try {
      const course = await Course.findByIdAndDelete(courseId);
      if (!course) throw new Error('Course not found');
      return course;
    } catch (error) {
      throw new Error(`Error deleting course: ${error.message}`);
    }
  }

  async softDelete(courseId) {
    if (!courseId) {
      throw new Error('Course ID is required');
    }
    
    try {
      const course = await Course.findByIdAndUpdate(
        courseId, 
        { 
          isDeleted: true, 
          deletedAt: new Date(),
          status: 'deleted'
        }, 
        { new: true, runValidators: true }
      );
      if (!course) {
        throw new Error('Course not found');
      }
      return course;
    } catch (error) {
      if (error.name === 'CastError') {
        throw new Error('Invalid course ID format');
      }
      throw new Error(`Error soft deleting course: ${error.message}`);
    }
  }

  async updateExpiredCourses(currentDate) {
    try {
      return await Course.updateMany(
        { 
          expiresAt: { $lte: currentDate },
          status: 'active'
        },
        { 
          status: 'expired'
        }
      );
    } catch (error) {
      throw new Error(`Error updating expired courses: ${error.message}`);
    }
  }

  async getById(courseId) {
    try {
      const course = await Course.findById(courseId).lean();
      if (!course) throw new Error('Course not found');
      return course;
    } catch (error) {
      throw new Error(`Error finding course: ${error.message}`);
    }
  }

  async getByIdForStudent(courseId) {
    if (!courseId) {
      throw new Error('Course ID is required');
    }
    
    try {
      const course = await Course.findById(courseId).lean();
      if (!course) {
        throw new Error('Course not found');
      }
      
      if (course.isDeleted) {
        throw new Error('COURSE_DELETED');
      }
      
      if (course.expiresAt && course.expiresAt <= new Date()) {
        // Update status atomically
        await Course.findByIdAndUpdate(courseId, { status: 'expired' });
        throw new Error('COURSE_EXPIRED');
      }
      
      return course;
    } catch (error) {
      if (error.name === 'CastError') {
        throw new Error('Invalid course ID format');
      }
      throw error;
    }
  }

  async getAll() {
    try {
      return await Course.find({}).lean();
    } catch (error) {
      throw new Error(`Error retrieving courses: ${error.message}`);
    }
  }

  async getCount(filter = {}) {
    try {
      return await Course.countDocuments(filter);
    } catch (error) {
      throw new Error(`Error counting courses: ${error.message}`);
    }
  }

  async getWithPagination(filter = {}, sort = {}, skip = 0, limit = 10, projection = null) {
    try {
      const query = Course.find(filter);
      if (projection) query.select(projection);
      return await query
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean();
    } catch (error) {
      throw new Error(`Error retrieving paginated courses: ${error.message}`);
    }
  }

  // Ultra-fast single-pass summary for Admin Course Management (NO questions/PDFs transferred!)
  async getAdminSummaryAndPage(filter = {}, sort = {}, skip = 0, limit = 10) {
    try {
      const [statsAgg, courses] = await Promise.all([
        Course.aggregate([
          { $match: filter },
          {
            $project: {
              chapterCount: {
                $reduce: {
                  input: { $ifNull: ['$subjects', []] },
                  initialValue: 0,
                  in: { $add: ['$$value', { $size: { $ifNull: ['$$this.chapters', []] } }] }
                }
              },
              questionCount: {
                $reduce: {
                  input: { $ifNull: ['$subjects', []] },
                  initialValue: 0,
                  in: {
                    $add: [
                      '$$value',
                      {
                        $reduce: {
                          input: { $ifNull: ['$$this.chapters', []] },
                          initialValue: 0,
                          in: { $add: ['$$value', { $size: { $ifNull: ['$$this.questions', []] } }] }
                        }
                      }
                    ]
                  }
                }
              }
            }
          },
          {
            $group: {
              _id: null,
              totalCourses: { $sum: 1 },
              totalChapters: { $sum: '$chapterCount' },
              totalQuestions: { $sum: '$questionCount' }
            }
          }
        ]),
        Course.aggregate([
          { $match: filter },
          { $sort: sort },
          { $skip: skip },
          { $limit: limit },
          {
            $project: {
              title: 1,
              description: 1,
              price: 1,
              isFree: 1,
              thumbnail: 1,
              isDeleted: 1,
              status: 1,
              expiresAt: 1,
              createdAt: 1,
              updatedAt: 1,
              subjectCount: { $size: { $ifNull: ['$subjects', []] } },
              chapterCount: {
                $reduce: {
                  input: { $ifNull: ['$subjects', []] },
                  initialValue: 0,
                  in: { $add: ['$$value', { $size: { $ifNull: ['$$this.chapters', []] } }] }
                }
              }
            }
          }
        ])
      ]);

      const stats = statsAgg[0] || {
        totalCourses: 0,
        totalChapters: 0,
        totalQuestions: 0
      };

      return { courses, ...stats };
    } catch (error) {
      throw new Error(`Error retrieving admin courses summary: ${error.message}`);
    }
  }

  async getTotalChapters(filter = {}) {
    try {
      const result = await Course.aggregate([
        { $match: filter },
        { $unwind: '$subjects' },
        { $unwind: '$subjects.chapters' },
        { $count: 'totalChapters' }
      ]);
      return result[0]?.totalChapters || 0;
    } catch (error) {
      throw new Error(`Error counting total chapters: ${error.message}`);
    }
  }

  async getTotalQuestions(filter = {}) {
    try {
      const result = await Course.aggregate([
        { $match: filter },
        { $unwind: '$subjects' },
        { $unwind: '$subjects.chapters' },
        { $unwind: '$subjects.chapters.questions' },
        { $count: 'totalQuestions' }
      ]);
      return result[0]?.totalQuestions || 0;
    } catch (error) {
      throw new Error(`Error counting total questions: ${error.message}`);
    }
  }
}

module.exports = new CourseRepository();
