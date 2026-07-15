const Test = require('../models/Test');
const College = require('../models/College');
const Course = require('../models/Course');
const AdminLog = require('../models/AdminLog');
const crypto = require('crypto');

// Helper function to generate a 7-character random alphanumeric string
const generateExamCode = () => {
  return crypto.randomBytes(4).toString('hex').slice(0, 7).toUpperCase();
};

exports.scheduleTest = async (req, res) => {
  try {
    const { collegeId, date, startTime, endTime, examCode: clientCode } = req.body;

    // Verify College is active
    const college = await College.findById(collegeId);
    if (!college || !college.isActive) {
      return res.status(400).json({ message: 'Cannot schedule test: Selected college is inactive or not found.' });
    }

    // Convert date and time strings to Date objects
    // Input from frontend is always "HH:MM" (from <input type="time">)
    // Use local time (setHours) so the admin's entered time is treated as
    // server-local time — consistent with new Date() checks at login.
    const parseDateTime = (dateStr, timeStr) => {
      const [hours, minutes] = timeStr.trim().split(':').map(Number);
      // Parse "YYYY-MM-DD" parts directly to avoid UTC-midnight offset issues
      const [year, month, day] = dateStr.split('-').map(Number);
      const d = new Date(year, month - 1, day, hours, minutes, 0, 0); // local time
      return d;
    };

    const startDateTime = parseDateTime(date, startTime);
    const endDateTime   = parseDateTime(date, endTime);

    // Validate that end time is after start time
    if (endDateTime <= startDateTime) {
      return res.status(400).json({ message: 'End time must be after start time.' });
    }

    // Use the frontend-supplied code if valid & unique; otherwise generate one
    const VALID_CODE = /^[A-Z0-9]{7}$/;
    let examCode;
    if (clientCode && VALID_CODE.test(clientCode.trim().toUpperCase())) {
      const already = await Test.findOne({ examCode: clientCode.trim().toUpperCase() });
      examCode = already ? generateExamCode() : clientCode.trim().toUpperCase();
    } else {
      examCode = generateExamCode();
    }
    // Guarantee uniqueness (fallback loop for generated codes)
    while (await Test.findOne({ examCode })) {
      examCode = generateExamCode();
    }

    const test = await Test.create({
      collegeId,
      date: new Date(date),
      startTime: startDateTime,
      endTime: endDateTime,
      examCode
    });

    await AdminLog.create({
      adminEmail: req.adminEmail,
      action: 'TEST_SCHEDULED',
      targetEntity: 'Test',
      targetId: test._id,
      changes: { newState: test.toObject() },
      ipAddress: req.ip
    });

    res.status(201).json(test);
  } catch (error) {
    console.error(error);
    res.status(400).json({ message: 'Error scheduling test', error: error.message });
  }
};

exports.getScheduledExams = async (req, res) => {
  try {
    const exams = await Test.find()
      .populate('collegeId', 'name')
      .populate('courseId', 'name')
      .sort({ createdAt: -1 });
    res.status(200).json(exams);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

/**
 * GET /api/admin/exams/attendance
 * Returns a map of { [examCode]: submittedCount } for all exam codes
 * so the frontend can determine Pending / Done / Not Done status.
 */
exports.getAttendance = async (req, res) => {
  try {
    const StudentPortal = require('../models/StudentPortal');
    // Count submitted students grouped by examCode
    const rows = await StudentPortal.aggregate([
      { $match: { 'examState.isSubmitted': true } },
      { $group: { _id: '$examCode', count: { $sum: 1 } } }
    ]);
    const map = {};
    rows.forEach(r => { if (r._id) map[r._id] = r.count; });
    res.status(200).json(map);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

/**
 * PUT /api/admin/exams/:id
 * Update an existing exam slot (reschedule Not Done slots).
 */
exports.updateExam = async (req, res) => {
  try {
    const { date, startTime, endTime } = req.body;
    const exam = await Test.findById(req.params.id);
    if (!exam) return res.status(404).json({ message: 'Exam not found.' });

    const parseDateTime = (dateStr, timeStr) => {
      const [hours, minutes] = timeStr.trim().split(':').map(Number);
      const [year, month, day] = dateStr.split('-').map(Number);
      return new Date(year, month - 1, day, hours, minutes, 0, 0);
    };

    const startDateTime = parseDateTime(date, startTime);
    const endDateTime   = parseDateTime(date, endTime);

    if (endDateTime <= startDateTime) {
      return res.status(400).json({ message: 'End time must be after start time.' });
    }

    exam.date      = new Date(date);
    exam.startTime = startDateTime;
    exam.endTime   = endDateTime;
    await exam.save();

    await AdminLog.create({
      adminEmail: req.adminEmail,
      action: 'TEST_RESCHEDULED',
      targetEntity: 'Test',
      targetId: exam._id,
      changes: { newState: exam.toObject() },
      ipAddress: req.ip
    });

    const populated = await Test.findById(exam._id).populate('collegeId', 'name');
    res.status(200).json(populated);
  } catch (error) {
    console.error(error);
    res.status(400).json({ message: 'Error updating exam', error: error.message });
  }
};
