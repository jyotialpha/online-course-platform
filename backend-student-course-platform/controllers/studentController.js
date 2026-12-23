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

      const sortStage =
        sortBy === 'lastTestAt'
          ? { lastTestAt: sortOrder, createdAt: -1 }
          : { [sortBy]: sortOrder, createdAt: -1 };

      // Run total count and paginated aggregation in parallel; exclude bulky testResults.answers
      const [totalStudents, studentsAgg] = await Promise.all([
        User.countDocuments(filter),
        User.aggregate([
          { $match: filter },
          {
            $addFields: {
              lastTestAt: {
                $ifNull: [{ $max: '$testResults.completedAt' }, null]
              },
              hasTestAttempt: {
                $cond: [{ $gt: [{ $size: { $ifNull: ['$testResults', []] } }, 0] }, 1, 0]
              },
              totalAttempts: { $size: { $ifNull: ['$testResults', []] } },
              averageScore: {
                $cond: [
                  { $gt: [{ $size: { $ifNull: ['$testResults', []] } }, 0] },
                  { $round: [{ $avg: '$testResults.score' }, 0] },
                  0
                ]
              },
              bestScore: {
                $ifNull: [{ $max: '$testResults.score' }, 0]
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
          {
            $project: {
              profile: 1,
              googleProfile: 1,
              email: 1,
              username: 1,
              createdAt: 1,
              enrolledCourses: 1,
              lastTestAt: 1,
              totalAttempts: 1,
              averageScore: 1,
              bestScore: 1
            }
          }
        ])
      ]);

      const studentsRaw = await User.populate(studentsAgg, {
        path: 'enrolledCourses.courseId',
        select: 'title description price isDeleted status'
      });

      const students = studentsRaw.map((student) => ({
        _id: student._id,
        profile: student.profile || {},
        googleProfile: student.googleProfile || {},
        email: student.email,
        username: student.username,
        createdAt: student.createdAt,
        enrolledCourses: student.enrolledCourses || [],
        testSummary: {
          totalAttempts: student.totalAttempts || 0,
          averageScore: student.averageScore || 0,
          bestScore: student.bestScore || 0,
          lastTestAt: student.lastTestAt || null
        }
      }));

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
      const rawTests = student.testResults || [];
      const hasAttempts = rawTests.length > 0;

      // Load slim course metadata and enrolled peer summaries in parallel (skip peer query if no attempts!)
      const [courses, peerStudents] = await Promise.all([
        courseObjectIds.length > 0
          ? Course.find({ _id: { $in: courseObjectIds } })
              .select(
                'title price isDeleted status subjects.title subjects.chapters._id subjects.chapters.title subjects.chapters.testDuration subjects.chapters.questions._id subjects.chapters.questions.question subjects.chapters.questions.options subjects.chapters.questions.correctAnswer subjects.chapters.questions.explanation'
              )
              .lean()
          : [],
        hasAttempts && courseObjectIds.length > 0
          ? User.find({
              role: 'student',
              'enrolledCourses.courseId': { $in: courseObjectIds }
            })
              .select('_id enrolledCourses.courseId testResults.courseId testResults.chapterId testResults.score testResults.timeSpent testResults.completedAt')
              .lean()
          : []
      ]);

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

      // Single-pass index of enrolled peer counts & best attempts per (courseId, chapterId)
      const rankCache = new Map();
      const uniqueAttemptPairs = new Set(
        rawTests
          .filter((t) => t.courseId && t.chapterId)
          .map((t) => `${t.courseId.toString()}:${t.chapterId.toString()}`)
      );

      if (uniqueAttemptPairs.size > 0 && peerStudents.length > 0) {
        const enrolledCountByCourse = new Map();
        const attemptsByPairAndPeer = new Map(); // pairKey -> Map(peerId -> attempts[])

        for (const peer of peerStudents) {
          const peerId = peer._id.toString();
          const peerCourseSet = new Set();
          for (const e of peer.enrolledCourses || []) {
            if (e.courseId) {
              const cid = e.courseId.toString();
              if (!peerCourseSet.has(cid)) {
                peerCourseSet.add(cid);
                enrolledCountByCourse.set(cid, (enrolledCountByCourse.get(cid) || 0) + 1);
              }
            }
          }
          for (const r of peer.testResults || []) {
            if (!r.courseId || !r.chapterId) continue;
            const cid = r.courseId.toString();
            if (!peerCourseSet.has(cid)) continue;
            const pairKey = `${cid}:${r.chapterId.toString()}`;
            if (!uniqueAttemptPairs.has(pairKey)) continue;
            let byPeer = attemptsByPairAndPeer.get(pairKey);
            if (!byPeer) {
              byPeer = new Map();
              attemptsByPairAndPeer.set(pairKey, byPeer);
            }
            let list = byPeer.get(peerId);
            if (!list) {
              list = [];
              byPeer.set(peerId, list);
            }
            list.push(r);
          }
        }

        const studentIdStr = student._id.toString();
        for (const pairKey of uniqueAttemptPairs) {
          const [cId] = pairKey.split(':');
          const totalEnrolled = enrolledCountByCourse.get(cId) || 0;
          const byPeer = attemptsByPairAndPeer.get(pairKey);
          const entries = [];
          if (byPeer) {
            for (const [peerId, peerAttempts] of byPeer.entries()) {
              const best = getBestAttempt(peerAttempts);
              entries.push({
                userId: peerId,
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
          const studentIdx = entries.findIndex((e) => e.userId === studentIdStr);
          rankCache.set(pairKey, {
            rank: studentIdx >= 0 ? studentIdx + 1 : null,
            totalParticipants: entries.length,
            totalEnrolled
          });
        }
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
            tabSwitchCount: Number(attempt.tabSwitchCount) || 0,
            copyAttemptCount: Number(attempt.copyAttemptCount) || 0,
            autoSubmittedReason: attempt.autoSubmittedReason || '',
            violationLog: Array.isArray(attempt.violationLog) ? attempt.violationLog : [],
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
      const flaggedAttemptsCount = enrichedAttempts.filter(
        (a) => a.tabSwitchCount > 0 || a.copyAttemptCount > 0 || a.autoSubmittedReason === 'tab_switch_limit'
      ).length;
      const totalTabSwitches = enrichedAttempts.reduce((s, a) => s + (a.tabSwitchCount || 0), 0);
      const totalStudyMinutes = (student.enrolledCourses || []).reduce(
        (s, e) => s + (Number(e.progress?.timeSpent) || 0),
        0
      );

      // Build clean enrolled courses summary with chapter counts & test attempt counts
      const enrolledCoursesDetailed = (student.enrolledCourses || []).map((enrollment) => {
        const cId = enrollment.courseId?._id?.toString() || enrollment.courseId?.toString() || '';
        const courseObj = courseMap.get(cId) || null;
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
            createdAt: student.createdAt
          },
          summary: {
            totalEnrolled: enrolledCoursesDetailed.length,
            totalAttempts,
            uniqueChaptersAttempted: uniqueAttemptPairs.size,
            averageScore,
            bestScore,
            totalTestTimeSeconds,
            totalStudyMinutes,
            flaggedAttemptsCount,
            totalTabSwitches
          },
          enrolledCoursesDetailed,
          testAttempts: enrichedAttempts
        }
      });
    } catch (error) {
      next(error);
    }
  }

  async getCourseStudents(req, res, next) {
    try {
      const { courseId } = req.params;
      if (!mongoose.Types.ObjectId.isValid(courseId)) {
        return res.status(400).json({ status: 'error', message: 'Invalid course ID' });
      }

      const courseObjectId = new mongoose.Types.ObjectId(courseId);
      const [course, studentsRaw] = await Promise.all([
        Course.findById(courseId)
          .select('title subjects.title subjects.chapters._id subjects.chapters.title subjects.chapters.testDuration subjects.chapters.maxAttempts subjects.chapters.questions._id isDeleted status')
          .lean(),
        User.find({
          role: 'student',
          $or: [
            { 'enrolledCourses.courseId': courseObjectId },
            { 'testResults.courseId': courseObjectId }
          ]
        })
          .select('profile googleProfile email username enrolledCourses testResults.courseId testResults.chapterId testResults.chapterTitle testResults.score testResults.timeSpent testResults.completedAt testResults.tabSwitchCount testResults.copyAttemptCount testResults.autoSubmittedReason createdAt')
          .lean()
      ]);

      if (!course) {
        return res.status(404).json({ status: 'error', message: 'Course not found' });
      }

      const selectedChapterId = req.query.chapterId ? String(req.query.chapterId).trim() : '';
      const search = req.query.search ? String(req.query.search).trim().toLowerCase() : '';

      // Build ordered list of tests (chapters) inside this course
      const chapters = [];
      const chapterTitleMap = new Map();
      for (const subject of course.subjects || []) {
        for (const chapter of subject.chapters || []) {
          const chId = chapter._id ? chapter._id.toString() : '';
          if (chId) {
            chapterTitleMap.set(chId, chapter.title || 'Untitled Test');
            chapters.push({
              chapterId: chId,
              title: chapter.title || 'Untitled Test',
              subjectTitle: subject.title || '',
              questionCount: chapter.questions?.length || 0,
              testDuration: Number(chapter.testDuration) > 0 ? Number(chapter.testDuration) : 30,
              maxAttempts: Number(chapter.maxAttempts) > 0 ? Math.floor(Number(chapter.maxAttempts)) : 0
            });
          }
        }
      }

      const rows = studentsRaw.map((student) => {
        const enrollment = (student.enrolledCourses || []).find(
          (e) => e.courseId && e.courseId.toString() === courseId
        );

        let attempts = (student.testResults || []).filter(
          (t) => t.courseId && t.courseId.toString() === courseId
        );

        if (selectedChapterId) {
          attempts = attempts.filter(
            (t) => t.chapterId && t.chapterId.toString() === selectedChapterId
          );
        }

        const attemptsCount = attempts.length;
        const bestAttempt = getBestAttempt(attempts);
        const sortedByRecent = [...attempts].sort(
          (a, b) => new Date(b.completedAt) - new Date(a.completedAt)
        );
        const latestAttempt = sortedByRecent[0] || null;
        const averageScore =
          attemptsCount > 0
            ? Math.round(
                attempts.reduce((sum, a) => sum + (Number(a.score) || 0), 0) / attemptsCount
              )
            : 0;

        const uniqueTests = new Set(
          attempts
            .filter((a) => a.chapterId)
            .map((a) => a.chapterId.toString())
        );

        const maxTabSwitches = attempts.reduce(
          (max, a) => Math.max(max, Number(a.tabSwitchCount) || 0),
          0
        );
        const totalTabSwitches = attempts.reduce(
          (sum, a) => sum + (Number(a.tabSwitchCount) || 0),
          0
        );
        const totalCopyAttempts = attempts.reduce(
          (sum, a) => sum + (Number(a.copyAttemptCount) || 0),
          0
        );
        const autoSubmittedCount = attempts.filter(
          (a) => a.autoSubmittedReason === 'tab_switch_limit'
        ).length;

        const displayName =
          student.profile?.name ||
          student.googleProfile?.name ||
          student.username ||
          student.email ||
          'Student';
        const displayEmail =
          student.googleProfile?.email || student.email || '';

        return {
          studentId: student._id.toString(),
          name: displayName,
          email: displayEmail,
          studentClass: student.profile?.studentClass || '',
          picture: student.googleProfile?.picture || '',
          enrolled: Boolean(enrollment),
          enrolledAt: enrollment?.enrolledAt || null,
          progress: Math.min(100, enrollment?.progress?.overallProgress || 0),
          attemptsCount,
          testsAttempted: uniqueTests.size,
          bestScore: bestAttempt ? Number(bestAttempt.score) || 0 : null,
          bestTimeSpent: bestAttempt ? Number(bestAttempt.timeSpent) || 0 : 0,
          bestCompletedAt: bestAttempt ? bestAttempt.completedAt : null,
          latestScore: latestAttempt ? Number(latestAttempt.score) || 0 : null,
          latestChapterTitle: latestAttempt
            ? chapterTitleMap.get(latestAttempt.chapterId?.toString()) ||
              latestAttempt.chapterTitle ||
              'Previous Test'
            : '',
          averageScore: attemptsCount > 0 ? averageScore : null,
          lastTestAt: latestAttempt ? latestAttempt.completedAt : null,
          maxTabSwitches,
          totalTabSwitches,
          totalCopyAttempts,
          autoSubmittedCount,
          rank: null
        };
      });

      // Compute rank across all students who attempted (specific test or overall course)
      const rankedParticipants = rows
        .filter((r) => r.attemptsCount > 0)
        .sort((a, b) => {
          if (b.bestScore !== a.bestScore) return b.bestScore - a.bestScore;
          if (!selectedChapterId && (b.averageScore || 0) !== (a.averageScore || 0)) {
            return (b.averageScore || 0) - (a.averageScore || 0);
          }
          if (a.bestTimeSpent !== b.bestTimeSpent) return a.bestTimeSpent - b.bestTimeSpent;
          return new Date(a.bestCompletedAt) - new Date(b.bestCompletedAt);
        });
      rankedParticipants.forEach((p, idx) => {
        p.rank = idx + 1;
      });

      // Apply search filter
      const filteredRows = search
        ? rows.filter(
            (r) =>
              r.name.toLowerCase().includes(search) ||
              r.email.toLowerCase().includes(search) ||
              r.studentClass.toLowerCase().includes(search)
          )
        : rows;

      // Sort: students who attempted most recently first, then non-attempters by enrollment date
      filteredRows.sort((a, b) => {
        const aHas = a.attemptsCount > 0 ? 1 : 0;
        const bHas = b.attemptsCount > 0 ? 1 : 0;
        if (bHas !== aHas) return bHas - aHas;
        if (a.lastTestAt && b.lastTestAt) {
          return new Date(b.lastTestAt) - new Date(a.lastTestAt);
        }
        return new Date(b.enrolledAt || 0) - new Date(a.enrolledAt || 0);
      });

      const attemptedCount = rows.filter((r) => r.attemptsCount > 0).length;
      const enrolledCount = rows.filter((r) => r.enrolled).length;

      res.json({
        status: 'success',
        data: {
          course: {
            _id: course._id,
            title: course.title
          },
          chapters,
          selectedChapterId: selectedChapterId || null,
          summary: {
            totalStudents: rows.length,
            enrolledCount,
            attemptedCount
          },
          students: filteredRows
        }
      });
    } catch (error) {
      next(error);
    }
  }

  async getPaymentAnalytics(req, res, next) {
    try {
      const Payment = require('../models/Payment');

      const [paidStats, failedTransactions, recentPayments] = await Promise.all([
        Payment.aggregate([
          { $match: { status: 'paid' } },
          { $group: { _id: null, totalRevenue: { $sum: '$amount' }, totalTransactions: { $sum: 1 } } }
        ]),
        Payment.countDocuments({ status: 'failed' }),
        Payment.find({ status: 'paid' })
          .populate('userId', 'profile.name googleProfile.name googleProfile.email')
          .populate('courseId', 'title price')
          .sort({ paidAt: -1 })
          .limit(10)
          .lean()
      ]);

      res.json({
        status: 'success',
        data: {
          totalRevenue: paidStats[0]?.totalRevenue || 0,
          totalTransactions: paidStats[0]?.totalTransactions || 0,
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
