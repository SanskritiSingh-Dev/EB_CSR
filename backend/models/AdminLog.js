const mongoose = require('mongoose');

const adminLogSchema = new mongoose.Schema({
  adminEmail: { type: String, required: true },
  action: { type: String, required: true }, // e.g., LOGIN, COLLEGE_ONBOARD, COURSE_EDIT, QUESTION_UPLOAD
  targetEntity: { type: String }, // e.g., College, Course, Question
  targetId: { type: mongoose.Schema.Types.ObjectId },
  changes: { 
    type: Object // keeping it simple: { previousState: {}, newState: {} }
  },
  ipAddress: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('AdminLog', adminLogSchema);
