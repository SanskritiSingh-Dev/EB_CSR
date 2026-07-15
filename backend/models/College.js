const mongoose = require('mongoose');

const collegeSchema = new mongoose.Schema({
  name: { type: String, required: true },
  code: { type: String, required: true, unique: true },
  location: { type: String, required: true },
  state: { type: String, required: true, default: 'Karnataka' },
  spocName: { type: String, required: false }, // Single Point of Contact
  email: { type: String, required: false },
  mobileNumber: { type: String, required: false },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('College', collegeSchema);
