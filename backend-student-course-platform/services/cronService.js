const cron = require('node-cron');
const courseService = require('./courseService');

class CronService {
  start() {
    // Run every day at midnight to check for expired courses
    cron.schedule('0 0 * * *', async () => {
      try {
        console.log('Running daily course expiration check...');
        await courseService.updateExpiredCourses();
        console.log('Course expiration check completed');
      } catch (error) {
        console.error('Error in course expiration check:', error);
      }
    });

    console.log('Cron service started - checking for expired courses daily at midnight');
  }
}

module.exports = new CronService();