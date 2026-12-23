/**
 * Course & URL sanitization helpers to prevent exposing paid PDFs,
 * mock test answer keys, and internal fields to unauthorized clients.
 */

const toPlainObject = (doc) => (doc && typeof doc.toObject === 'function' ? doc.toObject() : doc);

const sanitizeCourseForPublic = (course) => {
  const obj = toPlainObject(course);
  if (!obj) return obj;

  const result = {
    ...obj,
    isFree: obj.isFree !== undefined ? obj.isFree : obj.price === 0
  };

  if (Array.isArray(obj.subjects)) {
    result.subjects = obj.subjects.map((subject) => ({
      _id: subject._id,
      title: subject.title,
      description: subject.description,
      chapters: Array.isArray(subject.chapters)
        ? subject.chapters.map((chapter) => ({
            _id: chapter._id,
            title: chapter.title,
            description: chapter.description,
            hasPdf: Boolean(chapter.pdf),
            testDuration: Number(chapter.testDuration) > 0 ? Number(chapter.testDuration) : 30,
            maxAttempts: Number(chapter.maxAttempts) > 0 ? Math.floor(Number(chapter.maxAttempts)) : 0,
            questionCount: Array.isArray(chapter.questions) ? chapter.questions.length : 0
          }))
        : []
    }));
  }

  // Never expose legacy flat chapters with PDFs/answers
  delete result.chapters;
  return result;
};

const sanitizeChapterForEnrolledStudent = (chapter) => {
  const obj = toPlainObject(chapter);
  if (!obj) return obj;

  return {
    _id: obj._id,
    title: obj.title,
    description: obj.description,
    hasPdf: Boolean(obj.pdf),
    testDuration: Number(obj.testDuration) > 0 ? Number(obj.testDuration) : 30,
    maxAttempts: Number(obj.maxAttempts) > 0 ? Math.floor(Number(obj.maxAttempts)) : 0,
    questionCount: Array.isArray(obj.questions) ? obj.questions.length : 0,
    questions: Array.isArray(obj.questions)
      ? obj.questions.map((q) => ({
          _id: q._id,
          question: q.question,
          questionImage: q.questionImage || null,
          options: Array.isArray(q.options) ? q.options : []
          // correctAnswer and explanation intentionally omitted; graded server-side
        }))
      : []
  };
};

const sanitizeCourseForEnrolledStudent = (course) => {
  const obj = toPlainObject(course);
  if (!obj) return obj;

  const result = {
    ...obj,
    isFree: obj.isFree !== undefined ? obj.isFree : obj.price === 0
  };

  if (Array.isArray(obj.subjects)) {
    result.subjects = obj.subjects.map((subject) => ({
      _id: subject._id,
      title: subject.title,
      description: subject.description,
      chapters: Array.isArray(subject.chapters)
        ? subject.chapters.map(sanitizeChapterForEnrolledStudent)
        : []
    }));
  }

  delete result.chapters;
  return result;
};

const isAllowedS3Url = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') return false;

  const bucket = process.env.S3_BUCKET_NAME || 'jyoti-onlie-course';
  const region = process.env.AWS_REGION || 'ap-south-1';
  const host = parsed.hostname.toLowerCase();
  const bucketLower = bucket.toLowerCase();
  const regionLower = region.toLowerCase();

  // Virtual-hosted-style URLs for this bucket
  const allowedHosts = new Set([
    `${bucketLower}.s3.amazonaws.com`,
    `${bucketLower}.s3.${regionLower}.amazonaws.com`,
    `${bucketLower}.s3-${regionLower}.amazonaws.com`
  ]);

  if (allowedHosts.has(host)) return true;

  // Path-style URLs for this bucket
  const pathStyleHosts = new Set([
    's3.amazonaws.com',
    `s3.${regionLower}.amazonaws.com`,
    `s3-${regionLower}.amazonaws.com`
  ]);

  if (pathStyleHosts.has(host) && parsed.pathname.toLowerCase().startsWith(`/${bucketLower}/`)) {
    return true;
  }

  return false;
};

const extractSafeS3Key = (rawUrl) => {
  if (!isAllowedS3Url(rawUrl)) return null;
  let decodedRaw = rawUrl;
  try {
    decodedRaw = decodeURIComponent(rawUrl);
  } catch {
    return null;
  }
  if (decodedRaw.includes('..') || decodedRaw.includes('\\') || decodedRaw.includes('\0')) {
    return null;
  }
  const parsed = new URL(rawUrl);
  const bucket = (process.env.S3_BUCKET_NAME || 'jyoti-onlie-course').toLowerCase();
  let key = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));

  if (!parsed.hostname.toLowerCase().startsWith(`${bucket}.`)) {
    // Path-style URL: strip leading "<bucket>/"
    const prefix = `${bucket}/`;
    if (key.toLowerCase().startsWith(prefix)) {
      key = key.slice(prefix.length);
    } else {
      return null;
    }
  }

  if (!key || key.includes('..') || key.includes('\\') || key.includes('\0')) {
    return null;
  }

  return key;
};

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = {
  sanitizeCourseForPublic,
  sanitizeChapterForEnrolledStudent,
  sanitizeCourseForEnrolledStudent,
  isAllowedS3Url,
  extractSafeS3Key,
  escapeRegex
};
