const mongoose = require('mongoose');

const testSchema = new mongoose.Schema({
  collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true },
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course' }, // Optional field
  date: { type: Date, required: true },
  startTime: { type: Date, required: true }, // Full datetime for exam start
  endTime: { type: Date, required: true }, // Full datetime for exam end
  examCode: { type: String, required: true, unique: true }, // 7-char string
  testsConductedCount: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('Test', testSchema);
