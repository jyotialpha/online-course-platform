import { API_BASE_URL } from '../config/api';
import { cachedFetch, invalidateCache } from '../utils/apiCache';

class ProgressService {
  async updateChapterProgress(courseId, chapterId, timeSpent = 0) {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/student/progress/chapter`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          courseId,
          chapterId,
          timeSpent
        })
      });

      if (!response.ok) {
        const errorData = await response.text();
        console.error('Progress update failed:', response.status, errorData);
        throw new Error(`Failed to update chapter progress: ${response.status}`);
      }

      const result = await response.json();
      invalidateCache(`progress:${courseId}`);
      invalidateCache('analytics:');
      return result;
    } catch (error) {
      console.error('Error updating chapter progress:', error);
      throw error;
    }
  }

  async saveTestResult(testData) {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/student/progress/test-result`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(testData)
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        const error = new Error(errData.message || 'Failed to save test result');
        error.code = errData.code;
        error.maxAttempts = errData.maxAttempts;
        error.attemptsUsed = errData.attemptsUsed;
        throw error;
      }

      const result = await response.json();
      invalidateCache(`progress:${testData.courseId}`);
      invalidateCache('analytics:');
      return result;
    } catch (error) {
      console.error('Error saving test result:', error);
      throw error;
    }
  }

  async getCourseProgress(courseId) {
    try {
      const token = localStorage.getItem('token');
      return await cachedFetch(
        `progress:${courseId}`,
        async () => {
          const response = await fetch(`${API_BASE_URL}/api/student/progress/${courseId}`, {
            headers: {
              'Authorization': `Bearer ${token}`
            }
          });

          if (!response.ok) {
            throw new Error('Failed to fetch course progress');
          }

          return await response.json();
        },
        30000
      );
    } catch (error) {
      console.error('Error fetching course progress:', error);
      throw error;
    }
  }

  async getAnalytics(timeRange = 'all') {
    try {
      const token = localStorage.getItem('token');
      return await cachedFetch(
        `analytics:${timeRange}`,
        async () => {
          const response = await fetch(`${API_BASE_URL}/api/student/analytics?timeRange=${timeRange}`, {
            headers: {
              'Authorization': `Bearer ${token}`
            }
          });

          if (!response.ok) {
            throw new Error('Failed to fetch analytics');
          }

          return await response.json();
        },
        45000
      );
    } catch (error) {
      console.error('Error fetching analytics:', error);
      throw error;
    }
  }

  async resetCourseProgress(courseId) {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/student/reset/${courseId}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to reset progress');
      }

      const result = await response.json();
      invalidateCache(`progress:${courseId}`);
      invalidateCache('analytics:');
      return result;
    } catch (error) {
      console.error('Error resetting progress:', error);
      throw error;
    }
  }

  async getChapterRanking(courseId, chapterId) {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(
        `${API_BASE_URL}/api/student/mocktest/ranking/${courseId}/${chapterId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!response.ok) {
        throw new Error('Failed to fetch ranking');
      }
      return await response.json();
    } catch (error) {
      console.error('Error fetching ranking:', error);
      throw error;
    }
  }

  async getCertificateData(courseId, chapterId) {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(
        `${API_BASE_URL}/api/student/mocktest/certificate/${courseId}/${chapterId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || 'Failed to generate certificate');
      }
      return data;
    } catch (error) {
      console.error('Error fetching certificate:', error);
      throw error;
    }
  }

  async getProfile() {
    try {
      const token = localStorage.getItem('token');
      return await cachedFetch(
        'profile:me',
        async () => {
          const response = await fetch(`${API_BASE_URL}/api/student/profile`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          const data = await response.json().catch(() => ({}));
          if (!response.ok) {
            throw new Error(data.message || 'Failed to fetch profile');
          }
          return data;
        },
        60000
      );
    } catch (error) {
      console.error('Error fetching profile:', error);
      throw error;
    }
  }

  async updateProfile(profileData) {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/student/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(profileData)
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || 'Failed to update profile');
      }
      invalidateCache('profile:me');
      return data;
    } catch (error) {
      console.error('Error updating profile:', error);
      throw error;
    }
  }
}

export default new ProgressService();