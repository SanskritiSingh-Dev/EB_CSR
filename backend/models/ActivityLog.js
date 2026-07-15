const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'StudentPortal', required: true },
  examCode:  { type: String, default: null },
  collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true },
  eventType: {
    type: String,
    required: true,
    enum: ['LOGIN', 'START_EXAM', 'ANSWER_SAVED', 'TAB_SWITCH', 'AUTO_SUBMIT', 'MANUAL_SUBMIT', 'REGISTER']
  },
  details: {
    questionId:     { type: mongoose.Schema.Types.ObjectId, ref: 'Question', default: null },
    selectedOption: { type: Number, default: null },
    violationCount: { type: Number, default: null },
    ipAddress:      { type: String, default: null }
  },
  timestamp: { type: Date, default: Date.now }
}, { timestamps: false });

activityLogSchema.index({ studentId: 1, eventType: 1 });

module.exports = mongoose.model('ActivityLog', activityLogSchema);
