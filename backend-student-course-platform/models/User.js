const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  username: { type: String, unique: true, sparse: true }, // For admin
  email: { type: String, unique: true, sparse: true }, // For student (Google OAuth)
  password: { type: String, select: false }, // For admin
  googleId: { type: String, unique: true, sparse: true }, // For student
  googleProfile: {
    name: { type: String },
    photoUrl: { type: String },
    email: { type: String }
  },
  profile: {
    name: { type: String, trim: true, maxlength: 80 },
    studentClass: { type: String, trim: true, maxlength: 40 }
  },
  role: { type: String, enum: ['student', 'admin'], default: 'student' },
  enrolledCourses: [{
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    enrolledAt: { type: Date, default: Date.now },
    status: { type: String, enum: ['enrolled', 'purchased'], default: 'enrolled' },
    paymentId: { type: String },
    amount: { type: Number, default: 0 },
    progress: {
      completedChapters: [{ type: String }], // Chapter IDs
      lastAccessedChapter: { type: String },
      lastAccessedAt: { type: Date },
      overallProgress: { type: Number, default: 0 }, // Percentage
      timeSpent: { type: Number, default: 0 } // Minutes
    }
  }],
  testResults: [{
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    chapterId: { type: String, required: true },
    courseTitle: { type: String },
    subjectTitle: { type: String },
    chapterTitle: { type: String },
    attemptNumber: { type: Number, default: 1 },
    score: { type: Number, required: true },
    totalQuestions: { type: Number, required: true },
    correctAnswers: { type: Number, required: true },
    timeSpent: { type: Number, required: true }, // Seconds
    completedAt: { type: Date, default: Date.now },
    // Anti-cheat & integrity monitoring fields
    tabSwitchCount: { type: Number, default: 0 },
    copyAttemptCount: { type: Number, default: 0 },
    autoSubmittedReason: { type: String, default: '' }, // '' | 'time_up' | 'tab_switch_limit'
    violationLog: [{
      _id: false,
      type: { type: String }, // 'tab_switch' | 'copy_attempt' | 'fullscreen_exit'
      at: { type: Date },
      awaySeconds: { type: Number, default: 0 }
    }],
    answers: [{
      questionId: { type: String, required: true },
      selectedAnswer: { type: String, required: true },
      isCorrect: { type: Boolean, required: true },
      timeSpent: { type: Number, default: 0 } // Seconds per question
    }]
  }],
  createdAt: { type: Date, default: Date.now }
});

userSchema.index({ role: 1, createdAt: -1 });
userSchema.index({ role: 1, 'enrolledCourses.courseId': 1 });
userSchema.index({ role: 1, 'testResults.courseId': 1 });

module.exports = mongoose.model('User', userSchema);