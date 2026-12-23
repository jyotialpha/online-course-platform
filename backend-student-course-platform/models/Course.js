const mongoose = require('mongoose');

const QuestionSchema = new mongoose.Schema({
  question: { type: String, required: true },
  questionImage: { type: String }, // URL for question image
  options: [{ type: String, required: true }],
  correctAnswer: { type: Number, required: true },
  explanation: { type: String }
});

const ChapterSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  pdf: { type: String }, // store file path or URL, can be null
  testDuration: { type: Number, default: 30, min: 1, max: 600 }, // Total mock test duration in minutes for the entire test
  maxAttempts: { type: Number, default: 0, min: 0, max: 100 }, // 0 = Unlimited, 1-100 = max attempts per student
  questions: [QuestionSchema]
});

const SubjectSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  chapters: [ChapterSchema]
});

const CourseSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  price: { type: Number, required: true, default: 0 },
  isFree: { type: Boolean, default: true },
  thumbnail: { type: String },
  subjects: [SubjectSchema],
  // Course lifecycle management
  isDeleted: { type: Boolean, default: false },
  deletedAt: { type: Date },
  expiresAt: { type: Date }, // For paid courses - 1 year from creation
  status: { 
    type: String, 
    enum: ['active', 'expired', 'deleted'], 
    default: 'active' 
  }
}, { timestamps: true });

CourseSchema.index({ status: 1, isDeleted: 1, createdAt: -1 });
CourseSchema.index({ status: 1, expiresAt: 1 });

module.exports = mongoose.model('Course', CourseSchema);
