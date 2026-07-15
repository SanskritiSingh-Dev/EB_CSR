const mongoose = require('mongoose');

const resultAnswerSchema = new mongoose.Schema({
  questionId:          { type: mongoose.Schema.Types.ObjectId, ref: 'Question', required: true },
  selectedOptionIndex: { type: Number, default: null }, // null = skipped/unanswered
  isCorrect:           { type: Boolean, default: false },
  timeSpentInSeconds:  { type: Number,  default: 0 }
}, { _id: false });

const resultSchema = new mongoose.Schema({
  studentId:     { type: mongoose.Schema.Types.ObjectId, ref: 'StudentPortal', required: true },
  testId:        { type: mongoose.Schema.Types.ObjectId, ref: 'Test',          required: true },
  answers:       [resultAnswerSchema],
  aptitudeScore: { type: Number, default: 0 },
  logicalScore:  { type: Number, default: 0 },
  technicalScore:{ type: Number, default: 0 },
  frontendScore: { type: Number, default: 0 },
  totalMarks:    { type: Number, default: 0 },
  csrScore:      { type: Number, default: 0 },
  submittedAt:   { type: Date,   default: Date.now },
  autoSubmitted: { type: Boolean, default: false }
}, { timestamps: true });

resultSchema.index({ studentId: 1, testId: 1 }, { unique: true });

module.exports = mongoose.model('Result', resultSchema);
