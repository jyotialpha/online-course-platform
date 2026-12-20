const mongoose = require('mongoose');
const User = require('../models/User');
const Course = require('../models/Course');
const { escapeRegex } = require('../utils/courseSanitizer');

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

class StudentController {
  async getAllStudents(req, res, next) {
    try {
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
      const search = req.query.search || '';
      const allowedSortFields = new Set([
        'lastTestAt',
        'createdAt',
        'googleProfile.name',
        'profile.name',
        'googleProfile.email'
      ]);
      const sortBy = allowedSortFields.has(req.query.sortBy) ? req.query.sortBy : 'lastTestAt';
      const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;

      const skip = (page - 1) * limit;

      const filter = { role: 'student' };
      if (search) {
        const safeSearch = escapeRegex(search);
        filter.$or = [
          { 'profile.name': { $regex: safeSearch, $options: 'i' } },
          { 'profile.studentClass': { $regex: safeSearch, $options: 'i' } },
          { 'googleProfile.name': { $regex: safeSearch, $options: 'i' } },
          { 'googleProfile.email': { $regex: safeSearch, $options: 'i' } },
          { email: { $regex: safeSearch, $options: 'i' } }
        ];
      }

      const totalStudents = await User.countDocuments(filter);

      const sortStage =
        sortBy === 'lastTestAt'
          ? { lastTestAt: sortOrder, createdAt: -1 }
          : { [sortBy]: sortOrder, createdAt: -1 };

      // Sort across all students using each student's most recent test attempt date
      const studentsAgg = await User.aggregate([
        { $match: filter },
        {
          $addFields: {
            lastTestAt: {
              $ifNull: [{ $max: '$testResults.completedAt' }, null]
            },
            hasTestAttempt: {
              $cond: [{ $gt: [{ $size: { $ifNull: ['$testResults', []] } }, 0] }, 1, 0]
            }
          }
        },
        {
          $sort:
            sortBy === 'lastTestAt'
              ? { hasTestAttempt: -1, lastTestAt: sortOrder, createdAt: -1 }
              : sortStage
        },
        { $skip: skip },
        { $limit: limit },
        { $project: { password: 0 } }
      ]);

      const studentsRaw = await User.populate(studentsAgg, {
        path: 'enrolledCourses.courseId',
        select: 'title description price isDeleted status'
      });

      const students = studentsRaw.map((student) => {
        const tests = student.testResults || [];
        const totalAttempts = tests.length;
        const averageScore =
          totalAttempts > 0
            ? Math.round(tests.reduce((sum, t) => sum + (Number(t.score) || 0), 0) / totalAttempts)
            : 0;
        const bestScore =
          totalAttempts > 0
            ? Math.max(...tests.map((t) => Number(t.score) || 0))
            : 0;

        return {
          _id: student._id,
          profile: student.profile || {},
          googleProfile: student.googleProfile || {},
          email: student.email,
          username: student.username,
          createdAt: student.createdAt,
          enrolledCourses: student.enrolledCourses || [],
          testSummary: {
            totalAttempts,
            averageScore,
            bestScore,
            lastTestAt: student.lastTestAt || null
          }
        };
      });

      const totalPages = Math.ceil(totalStudents / limit) || 1;

      res.json({
        status: 'success',
        results: students.length,
        pagination: {
          currentPage: page,
          totalPages,
          totalStudents,
          limit,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1
        },
        data: { students }
      });
    } catch (error) {
      next(error);
    }
  }

  async getStudentById(req, res, next) {
    try {
      const { studentId } = req.params;
      if (!mongoose.Types.ObjectId.isValid(studentId)) {
        return res.status(400).json({ status: 'error', message: 'Invalid student ID' });
      }

      const student = await User.findById(studentId)
        .populate('enrolledCourses.courseId', 'title description price subjects isDeleted status')
        .select('-password')
        .lean();

      if (!student || student.role !== 'student') {
        return res.status(404).json({
          status: 'error',
          message: 'Student not found'
        });
      }

      // Collect all course IDs referenced by enrolledCourses or testResults
      const courseIdSet = new Set();
      (student.enrolledCourses || []).forEach((e) => {
        const id = e.courseId?._id || e.courseId;
        if (id && mongoose.Types.ObjectId.isValid(id.toString())) {
          courseIdSet.add(id.toString());
        }
      });
      (student.testResults || []).forEach((t) => {
        if (t.courseId && mongoose.Types.ObjectId.isValid(t.courseId.toString())) {
          courseIdSet.add(t.courseId.toString());
        }
      });

      const courseObjectIds = [...courseIdSet].map((id) => new mongoose.Types.ObjectId(id));

      // Load course metadata & questions map for readable names and answer details
      const courses = await Course.find({ _id: { $in: courseObjectIds } }).lean();
      const courseMap = new Map();
      const chapterMap = new Map(); // `${courseId}:${chapterId}` -> { subjectTitle, chapter }

      for (const course of courses) {
        const cId = course._id.toString();
        courseMap.set(cId, course);
        for (const subject of course.subjects || []) {
          for (const chapter of subject.chapters || []) {
            if (chapter._id) {
              chapterMap.set(`${cId}:${chapter._id.toString()}`, {
                subjectTitle: subject.title || '',
                chapter
              });
            }
          }
        }
      }

      // Fetch all enrolled peers across these courses once to compute accurate chapter ranks
      const peerStudents = await User.find({
        role: 'student',
        'enrolledCourses.courseId': { $in: courseObjectIds }
      })
        .select('_id enrolledCourses.courseId testResults')
        .lean();

      // Build rank cache for every (courseId, chapterId) attempted by this student
      const rankCache = new Map();
      const rawTests = student.testResults || [];
      const uniqueAttemptPairs = new Set(
        rawTests
          .filter((t) => t.courseId && t.chapterId)
          .map((t) => `${t.courseId.toString()}:${t.chapterId.toString()}`)
      );

      for (const pairKey of uniqueAttemptPairs) {
        const [cId, chId] = pairKey.split(':');
        const enrolledPeers = peerStudents.filter((p) =>
          (p.enrolledCourses || []).some((e) => e.courseId && e.courseId.toString() === cId)
        );
        const totalEnrolled = enrolledPeers.length;

        const entries = [];
        for (const peer of enrolledPeers) {
          const peerAttempts = (peer.testResults || []).filter(
            (r) =>
              r.courseId &&
              r.chapterId &&
              r.courseId.toString() === cId &&
              r.chapterId.toString() === chId
          );
          if (peerAttempts.length > 0) {
            const best = getBestAttempt(peerAttempts);
            entries.push({
              userId: peer._id.toString(),
              bestScore: best.score,
              timeSpent: Number(best.timeSpent) || 0,
              completedAt: best.completedAt
            });
          }
        }

        entries.sort((a, b) => {
          if (b.bestScore !== a.bestScore) return b.bestScore - a.bestScore;
          if (a.timeSpent !== b.timeSpent) return a.timeSpent - b.timeSpent;
          return new Date(a.completedAt) - new Date(b.completedAt);
        });

        const studentIdx = entries.findIndex((e) => e.userId === student._id.toString());
        rankCache.set(pairKey, {
          rank: studentIdx >= 0 ? studentIdx + 1 : null,
          totalParticipants: entries.length,
          totalEnrolled
        });
      }

      // Group student's own attempts by chapter to assign accurate attemptNumber & isBest
      const groupedByChapter = new Map();
      rawTests.forEach((t) => {
        const key = `${t.courseId?.toString() || 'unknown'}:${t.chapterId?.toString() || 'unknown'}`;
        if (!groupedByChapter.has(key)) groupedByChapter.set(key, []);
        groupedByChapter.get(key).push(t);
      });

      const enrichedAttempts = [];
      for (const [pairKey, attempts] of groupedByChapter.entries()) {
        const [cId, chId] = pairKey.split(':');
        const course = courseMap.get(cId);
        let chapterInfo = chapterMap.get(pairKey) || null;
        let recoveredFromLegacy = false;

        // Recover old chapter metadata when a previous course edit regenerated chapter _id
        if (!chapterInfo && course && Array.isArray(course.subjects)) {
          const sampleAttempt = attempts[0];
          const expectedTotal = Number(sampleAttempt?.totalQuestions) || 0;
          const allCourseChapters = [];
          for (const subj of course.subjects) {
            for (const ch of subj.chapters || []) {
              allCourseChapters.push({ subjectTitle: subj.title || '', chapter: ch });
            }
          }

          // Strategy 1: Match by snapshot title if saved on the attempt
          if (sampleAttempt?.chapterTitle) {
            chapterInfo =
              allCourseChapters.find(
                (entry) => entry.chapter.title === sampleAttempt.chapterTitle
              ) || null;
          }

          // Strategy 2: Match by question count + overlapping selectedAnswer strings
          if (!chapterInfo && expectedTotal > 0) {
            const countMatches = allCourseChapters.filter(
              (entry) => (entry.chapter.questions?.length || 0) === expectedTotal
            );

            if (countMatches.length === 1) {
              chapterInfo = countMatches[0];
              recoveredFromLegacy = true;
            } else if (countMatches.length > 1) {
              const selectedSet = new Set(
                (sampleAttempt?.answers || [])
                  .map((a) => a.selectedAnswer)
                  .filter((val) => val && val !== 'Unanswered')
              );
              let bestMatch = null;
              let bestHits = 0;
              for (const entry of countMatches) {
                const optionSet = new Set();
                (entry.chapter.questions || []).forEach((q) => {
                  (q.options || []).forEach((opt) => optionSet.add(opt));
                });
                let hits = 0;
                selectedSet.forEach((val) => {
                  if (optionSet.has(val)) hits++;
                });
                if (hits > bestHits) {
                  bestHits = hits;
                  bestMatch = entry;
                }
              }
              if (bestMatch && bestHits > 0) {
                chapterInfo = bestMatch;
                recoveredFromLegacy = true;
              }
            }
          }
        }

        const chapterObj = chapterInfo?.chapter || null;
        const rankInfo = rankCache.get(pairKey) || {
          rank: null,
          totalParticipants: 0,
          totalEnrolled: 0
        };

        const bestAttempt = getBestAttempt(attempts);
        const chronological = [...attempts].sort(
          (a, b) => new Date(a.completedAt) - new Date(b.completedAt)
        );

        const questionMap = new Map();
        (chapterObj?.questions || []).forEach((q, idx) => {
          if (q._id) questionMap.set(q._id.toString(), q);
          questionMap.set(idx.toString(), q);
        });

        chronological.forEach((attempt, idx) => {
          const isBest =
            bestAttempt &&
            ((attempt._id && bestAttempt._id && attempt._id.toString() === bestAttempt._id.toString()) ||
              attempt === bestAttempt);

          const detailedAnswers = (attempt.answers || []).map((ans, ansIdx) => {
            const q =
              questionMap.get(ans.questionId?.toString()) ||
              chapterObj?.questions?.[ansIdx] ||
              null;
            const correctAnswerText =
              q && Array.isArray(q.options) && q.options[q.correctAnswer] !== undefined
                ? q.options[q.correctAnswer]
                : '';

            return {
              questionId: ans.questionId,
              question: q?.question || `Question ${ansIdx + 1}`,
              selectedAnswer: ans.selectedAnswer || 'Unanswered',
              correctAnswer: correctAnswerText,
              isCorrect: Boolean(ans.isCorrect),
              explanation: q?.explanation || '',
              timeSpent: Number(ans.timeSpent) || 0
            };
          });

          const fallbackChapterTitle = attempt.chapterTitle
            || (attempt.totalQuestions
              ? `Previous Test (${attempt.totalQuestions} Questions)`
              : 'Previous Test');

          enrichedAttempts.push({
            _id: attempt._id || `${pairKey}-${idx}`,
            courseId: cId,
            courseTitle: course?.title || attempt.courseTitle || 'Deleted Course',
            courseDeleted: Boolean(!course || course.isDeleted || course.status === 'deleted'),
            subjectTitle: chapterInfo?.subjectTitle || attempt.subjectTitle || '',
            chapterId: chId,
            chapterTitle: chapterObj?.title || fallbackChapterTitle,
            isLegacyChapterId: recoveredFromLegacy || !chapterObj,
            testDuration: Number(chapterObj?.testDuration) > 0 ? Number(chapterObj.testDuration) : 30,
            attemptNumber: attempt.attemptNumber || idx + 1,
            totalChapterAttempts: chronological.length,
            isBest: Boolean(isBest),
            score: Number(attempt.score) || 0,
            correctAnswers: Number(attempt.correctAnswers) || 0,
            totalQuestions: Number(attempt.totalQuestions) || 0,
            timeSpent: Number(attempt.timeSpent) || 0,
            completedAt: attempt.completedAt,
            rank: rankInfo.rank,
            totalParticipants: rankInfo.totalParticipants,
            totalEnrolled: rankInfo.totalEnrolled,
            detailedAnswers
          });
        });
      }

      // Sort all attempts newest first
      enrichedAttempts.sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));

      const totalAttempts = enrichedAttempts.length;
      const averageScore =
        totalAttempts > 0
          ? Math.round(enrichedAttempts.reduce((s, a) => s + a.score, 0) / totalAttempts)
          : 0;
      const bestScore =
        totalAttempts > 0 ? Math.max(...enrichedAttempts.map((a) => a.score)) : 0;
      const totalTestTimeSeconds = enrichedAttempts.reduce((s, a) => s + a.timeSpent, 0);
      const totalStudyMinutes = (student.enrolledCourses || []).reduce(
        (s, e) => s + (Number(e.progress?.timeSpent) || 0),
        0
      );

      // Build clean enrolled courses summary with chapter counts & test attempt counts
      const enrolledCoursesDetailed = (student.enrolledCourses || []).map((enrollment) => {
        const courseObj = enrollment.courseId;
        const cId = courseObj?._id?.toString() || enrollment.courseId?.toString() || '';
        const courseAttempts = enrichedAttempts.filter((a) => a.courseId === cId);
        const totalChapters = (courseObj?.subjects || []).reduce(
          (sum, subj) => sum + (subj.chapters?.length || 0),
          0
        );
        const courseAvgScore =
          courseAttempts.length > 0
            ? Math.round(
                courseAttempts.reduce((s, a) => s + a.score, 0) / courseAttempts.length
              )
            : 0;

        return {
          courseId: cId,
          title: courseObj?.title || 'Deleted Course',
          isDeleted: Boolean(!courseObj || courseObj.isDeleted || courseObj.status === 'deleted'),
          status: courseObj?.status || enrollment.status,
          enrollmentStatus: enrollment.status,
          enrolledAt: enrollment.enrolledAt,
          amount: enrollment.amount ?? courseObj?.price ?? 0,
          progress: Math.min(100, enrollment.progress?.overallProgress || 0),
          completedChaptersCount: enrollment.progress?.completedChapters?.length || 0,
          totalChapters,
          timeSpentMinutes: Number(enrollment.progress?.timeSpent) || 0,
          attemptsCount: courseAttempts.length,
          averageScore: courseAvgScore
        };
      });

      res.json({
        status: 'success',
        data: {
          student: {
            _id: student._id,
            profile: student.profile || {},
            googleProfile: student.googleProfile || {},
            email: student.email,
            username: student.username,
            createdAt: student.createdAt,
            enrolledCourses: student.enrolledCourses || [],
            testResults: student.testResults || []
          },
          summary: {
            totalEnrolled: enrolledCoursesDetailed.length,
            totalAttempts,
            uniqueChaptersAttempted: uniqueAttemptPairs.size,
            averageScore,
            bestScore,
            totalTestTimeSeconds,
            totalStudyMinutes
          },
          enrolledCoursesDetailed,
          testAttempts: enrichedAttempts
        }
      });
    } catch (error) {
      next(error);
    }
  }

  async getPaymentAnalytics(req, res, next) {
    try {
      const Payment = require('../models/Payment');

      const totalRevenue = await Payment.aggregate([
        { $match: { status: 'paid' } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]);

      const totalTransactions = await Payment.countDocuments({ status: 'paid' });
      const failedTransactions = await Payment.countDocuments({ status: 'failed' });

      const recentPayments = await Payment.find({ status: 'paid' })
        .populate('userId', 'profile.name googleProfile.name googleProfile.email')
        .populate('courseId', 'title price')
        .sort({ paidAt: -1 })
        .limit(10);

      res.json({
        status: 'success',
        data: {
          totalRevenue: totalRevenue[0]?.total || 0,
          totalTransactions,
          failedTransactions,
          recentPayments
        }
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new StudentController();
