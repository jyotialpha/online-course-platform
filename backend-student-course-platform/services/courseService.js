const courseRepository = require('../repositories/courseRepository');

class CourseService {


  async updateCourse(courseId, updateData) {
    this.validateCourseData(updateData, true);
    return await courseRepository.update(courseId, updateData);
  }

  async deleteCourse(courseId) {
    if (!courseId || typeof courseId !== 'string') {
      throw new Error('Valid course ID is required');
    }
    
    try {
      const course = await courseRepository.getById(courseId);
      
      // Check if course is paid - paid courses cannot be deleted
      if (!course.isFree && course.price > 0) {
        throw new Error('Paid courses cannot be deleted. They will expire automatically after 1 year.');
      }
      
      // Check if course is already deleted
      if (course.isDeleted) {
        throw new Error('Course is already deleted');
      }
      
      // Only free courses can be deleted
      return await courseRepository.softDelete(courseId);
    } catch (error) {
      if (error.message.includes('Course not found')) {
        throw new Error('Course not found or has been removed');
      }
      throw error;
    }
  }

  async deleteCourseWithFiles(courseId) {
    if (!courseId || typeof courseId !== 'string') {
      throw new Error('Valid course ID is required');
    }
    
    try {
      const course = await courseRepository.getById(courseId);
      
      // Check if course is paid
      if (!course.isFree && course.price > 0) {
        throw new Error('Paid courses cannot be deleted. They will expire automatically after 1 year.');
      }
      
      // Check if course is already deleted
      if (course.isDeleted) {
        throw new Error('Course is already deleted');
      }
      
      // Soft delete course (mark as deleted)
      await courseRepository.softDelete(courseId);
      
      // Delete associated files from S3 for free courses only
      try {
        await this.deleteAssociatedFiles(course);
      } catch (fileError) {
        console.error('Warning: Failed to delete some course files:', fileError.message);
        // Don't fail the entire operation if file deletion fails
      }
      
      return course;
    } catch (error) {
      if (error.message.includes('Course not found')) {
        throw new Error('Course not found or has been removed');
      }
      throw new Error(`Error deleting course: ${error.message}`);
    }
  }

  async deleteAssociatedFiles(course) {
    try {
      const { DeleteObjectCommand } = require('@aws-sdk/client-s3');
      const { s3Client } = require('../config/s3');
      
      const filesToDelete = [];
      
      // Add thumbnail to deletion list
      if (course.thumbnail) {
        const url = new URL(course.thumbnail);
        filesToDelete.push(url.pathname.substring(1));
      }
      
      // Add chapter PDFs to deletion list
      if (course.subjects) {
        course.subjects.forEach(subject => {
          if (subject.chapters) {
            subject.chapters.forEach(chapter => {
              if (chapter.pdf) {
                const url = new URL(chapter.pdf);
                filesToDelete.push(url.pathname.substring(1));
              }
            });
          }
        });
      }
      
      // Delete all files from S3
      for (const key of filesToDelete) {
        try {
          const command = new DeleteObjectCommand({
            Bucket: process.env.S3_BUCKET_NAME || 'jyoti-onlie-course',
            Key: key
          });
          await s3Client.send(command);
          console.log(`Deleted file from S3: ${key}`);
        } catch (error) {
          console.error(`Failed to delete file ${key}:`, error);
        }
      }
    } catch (error) {
      console.error('Error deleting associated files:', error);
    }
  }

  async getCourse(courseId) {
    return await courseRepository.getById(courseId);
  }

  async getAllCourses() {
    // console.log('CourseService: getAllCourses called');
    const courses = await courseRepository.getAll();
    // console.log('CourseService: courses from repository:', courses);
    return courses;
  }

  async getCourseCount(filter = {}) {
    // console.log('CourseService: getCourseCount called with filter:', filter);
    return await courseRepository.getCount(filter);
  }

  async getCoursesWithPagination(filter = {}, sort = {}, skip = 0, limit = 10) {
    // console.log('CourseService: getCoursesWithPagination called:', { filter, sort, skip, limit });
    return await courseRepository.getWithPagination(filter, sort, skip, limit);
  }

  // Admin-specific methods that include deleted courses
  async getAllCoursesForAdmin() {
    return await courseRepository.getAll();
  }

  async getCourseCountForAdmin(filter = {}) {
    return await courseRepository.getCount(filter);
  }

  async getCoursesWithPaginationForAdmin(filter = {}, sort = {}, skip = 0, limit = 10) {
    return await courseRepository.getWithPagination(filter, sort, skip, limit);
  }

  async getTotalChapters(filter = {}) {
    // console.log('CourseService: getTotalChapters called with filter:', filter);
    return await courseRepository.getTotalChapters(filter);
  }

  async getTotalQuestions(filter = {}) {
    // console.log('CourseService: getTotalQuestions called with filter:', filter);
    return await courseRepository.getTotalQuestions(filter);
  }

  async createCourse(courseData) {
    this.validateCourseData(courseData);
    
    // Set expiration date for paid courses (1 year from creation)
    if (!courseData.isFree && courseData.price > 0) {
      const expirationDate = new Date();
      expirationDate.setFullYear(expirationDate.getFullYear() + 1);
      courseData.expiresAt = expirationDate;
    }
    
    return await courseRepository.create(courseData);
  }

  // Method to check and update expired courses
  async updateExpiredCourses() {
    try {
      const now = new Date();
      const result = await courseRepository.updateExpiredCourses(now);
      console.log(`Updated ${result.modifiedCount} expired courses`);
      return result;
    } catch (error) {
      console.error('Failed to update expired courses:', error.message);
      throw new Error(`Failed to update expired courses: ${error.message}`);
    }
  }

  validateCourseData(courseData, isUpdate = false) {
    const { title, description, price, subjects } = courseData;

    if (!isUpdate || title !== undefined) {
      if (!title || typeof title !== 'string' || !title.trim()) {
        throw new Error('Course title is required');
      }
    }

    if (!isUpdate || description !== undefined) {
      if (!description || typeof description !== 'string' || !description.trim()) {
        throw new Error('Course description is required');
      }
    }

    if (!isUpdate || price !== undefined) {
      if (price === undefined || price === null || isNaN(Number(price)) || price < 0) {
        throw new Error('Course price must be a non-negative number');
      }
    }

    // Set isFree based on price if not explicitly provided
    if (courseData.isFree === undefined) {
      courseData.isFree = !courseData.price || courseData.price === 0;
    }

    if (!isUpdate || subjects !== undefined) {
      if (!Array.isArray(subjects) || subjects.length === 0) {
        throw new Error('At least one subject is required');
      }

      subjects.forEach((subject, subjectIndex) => {
        if (!subject.title || !subject.chapters || !Array.isArray(subject.chapters)) {
          throw new Error(`Subject ${subjectIndex + 1} is missing required fields`);
        }

        if (subject.chapters.length === 0) {
          throw new Error(`Subject ${subjectIndex + 1} must have at least one chapter`);
        }

        subject.chapters.forEach((chapter, chapterIndex) => {
          if (!chapter.title || typeof chapter.title !== 'string' || !chapter.title.trim()) {
            throw new Error(`Chapter ${chapterIndex + 1} in subject ${subjectIndex + 1} is missing title`);
          }
          
          if (!chapter.description || typeof chapter.description !== 'string' || !chapter.description.trim()) {
            throw new Error(`Chapter ${chapterIndex + 1} in subject ${subjectIndex + 1} is missing description`);
          }

          if (chapter.testDuration !== undefined && chapter.testDuration !== null && chapter.testDuration !== '') {
            const duration = Number(chapter.testDuration);
            if (!Number.isFinite(duration) || duration < 0 || duration > 600) {
              throw new Error(`Invalid testDuration in subject ${subjectIndex + 1}, chapter ${chapterIndex + 1}. Must be between 1 and 600 minutes.`);
            }
            chapter.testDuration = duration === 0 ? 30 : Math.round(duration);
          } else {
            chapter.testDuration = 30;
          }

          if (chapter.maxAttempts !== undefined && chapter.maxAttempts !== null && chapter.maxAttempts !== '') {
            const limit = Number(chapter.maxAttempts);
            if (!Number.isFinite(limit) || !Number.isInteger(limit) || limit < 0 || limit > 100) {
              throw new Error(`Invalid maxAttempts in subject ${subjectIndex + 1}, chapter ${chapterIndex + 1}. Use 0 for unlimited or a whole number between 1 and 100.`);
            }
            chapter.maxAttempts = limit;
          } else {
            chapter.maxAttempts = 0;
          }

          if (!chapter.questions || !Array.isArray(chapter.questions)) {
            throw new Error(`Chapter ${chapterIndex + 1} in subject ${subjectIndex + 1} must have questions array`);
          }

          chapter.questions.forEach((question, qIndex) => {
            if (!question.question || !Array.isArray(question.options) || 
                question.correctAnswer === undefined) {
              throw new Error(`Invalid question format in subject ${subjectIndex + 1}, chapter ${chapterIndex + 1}, question ${qIndex + 1}`);
            }
            
            // Validate that all options are non-empty strings
            if (question.options.some(option => typeof option !== 'string' || !option.trim())) {
              throw new Error(`All options must be non-empty in subject ${subjectIndex + 1}, chapter ${chapterIndex + 1}, question ${qIndex + 1}`);
            }
            
            // Validate correctAnswer is within bounds
            if (question.correctAnswer < 0 || question.correctAnswer >= question.options.length) {
              throw new Error(`Invalid correctAnswer index in subject ${subjectIndex + 1}, chapter ${chapterIndex + 1}, question ${qIndex + 1}`);
            }
          });
        });
      });
    }
  }
}

module.exports = new CourseService();
