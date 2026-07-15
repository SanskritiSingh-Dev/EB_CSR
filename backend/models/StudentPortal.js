const mongoose = require('mongoose');

const answerSchema = new mongoose.Schema({
  questionId:          { type: mongoose.Schema.Types.ObjectId, ref: 'Question', required: true },
  selectedOptionIndex: { type: Number, default: null }, // 0=A,1=B,2=C,3=D; null = not answered
  timeSpentInSeconds:  { type: Number, default: 0 }
}, { _id: false });

const examStateSchema = new mongoose.Schema({
  isStarted:               { type: Boolean, default: false },
  isSubmitted:             { type: Boolean, default: false },
  startedAt:               { type: Date,    default: null },
  lastSavedAt:             { type: Date,    default: null },
  currentQuestionIndex:    { type: Number,  default: 0 },
  currentQuestionStartTime:{ type: Date,    default: null },
  tabSwitchViolations:     { type: Number,  default: 0 },
  jumbledQuestionIds:      [{ type: mongoose.Schema.Types.ObjectId, ref: 'Question' }],
  answers:                 [answerSchema]
}, { _id: false });

const scoresSchema = new mongoose.Schema({
  aptitudeScore:  { type: Number, default: 0 },
  logicalScore:   { type: Number, default: 0 },
  technicalScore: { type: Number, default: 0 },
  frontendScore:  { type: Number, default: 0 },
  csrTotalScore:  { type: Number, default: 0 }
}, { _id: false });

const studentPortalSchema = new mongoose.Schema({
  fullName:            { type: String,  required: true },
  email:               { type: String,  required: true, unique: true, lowercase: true, trim: true },
  dob:                 { type: Date,    required: true },
  phoneNumber:         { type: String,  required: true, unique: true },
  collegeId:           { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true },
  location:            { type: String,  required: true }, // student's district / current location
  state:               { type: String,  default: '' },     // student's state (geographical tracking)
  branch:              { type: String,  required: true },
  highestQualification:{ type: String,  required: true },
  aggregateMarks:      { type: Number,  required: true },
  yearOfPassing:       { type: Number,  required: true },
  courseId:            { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
  selectedInCampusDrive: { type: String, enum: ['Yes', 'No', ''], default: '' },
  examCode:            { type: String,  default: null }, // validated against Tests.examCode - set later
  testId:              { type: mongoose.Schema.Types.ObjectId, ref: 'Test', default: null }, // set later
  registrationDate:    { type: Date,    default: Date.now },
  examState:           { type: examStateSchema, default: () => ({}) },
  scores:              { type: scoresSchema,    default: () => ({}) }
}, { timestamps: true });

// Compound index for quick lookup during login
studentPortalSchema.index({ email: 1, examCode: 1 });

module.exports = mongoose.model('StudentPortal', studentPortalSchema);
