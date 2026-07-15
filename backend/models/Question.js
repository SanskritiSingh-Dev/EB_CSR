const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
  courseId:  { type: mongoose.Schema.Types.ObjectId, ref: 'Course',  required: true },
  type: {
    type: String,
    required: true,
    enum: ['aptitude', 'logical', 'programming', 'frontend']
  },
  question:      { type: String, required: true },
  optionA:       { type: String, required: true },
  optionB:       { type: String, required: true },
  optionC:       { type: String, required: true },
  optionD:       { type: String, required: true },
  correctAnswer: { type: String, required: true, enum: ['A', 'B', 'C', 'D'] }
}, { timestamps: true });

module.exports = mongoose.model('Question', questionSchema);
