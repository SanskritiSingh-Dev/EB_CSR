const jwt = require('jsonwebtoken');
const StudentPortal = require('../models/StudentPortal');
const College = require('../models/College');
const Course = require('../models/Course');
const Test = require('../models/Test');
const ActivityLog = require('../models/ActivityLog');

/* ─────────────────────────────────────────────────────────────────────────
   REGISTER
   POST /api/student/auth/register
   
   Students register WITHOUT exam code.
   Exam code validation happens at login (Screen C).
───────────────────────────────────────────────────────────────────────── */
exports.register = async (req, res) => {
  try {
    const {
      fullName,
      email,
      dob,
      phoneNumber,
      collegeName,
      location,
      state,
      branch,
      highestQualification,
      aggregateMarks,
      yearOfPassing,
      courseName,
      selectedInCampusDrive
    } = req.body;

    // ── 1. Basic presence checks ────────────────────────────────────────
    const required = { fullName, email, dob, phoneNumber, collegeName, location, branch, highestQualification, aggregateMarks, yearOfPassing, courseName };
    const missing = Object.entries(required)
      .filter(([, v]) => v === undefined || v === null || v === '')
      .map(([k]) => k);
    if (missing.length) {
      return res.status(400).json({ message: `Missing required fields: ${missing.join(', ')}` });
    }

    // ── 2. Phone number validation (exactly 10 digits) ─────────────────
    const cleanPhone = phoneNumber.trim();
    if (!/^\d{10}$/.test(cleanPhone)) {
      return res.status(400).json({ message: 'Phone number must be exactly 10 digits.' });
    }

    // ── 3. Duplicate email check ────────────────────────────────────────
    const existingEmail = await StudentPortal.findOne({ email: email.toLowerCase().trim() });
    if (existingEmail) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    // ── 4. Duplicate phone number check ────────────────────────────────
    const existingPhone = await StudentPortal.findOne({ phoneNumber: cleanPhone });
    if (existingPhone) {
      return res.status(409).json({ message: 'An account with this phone number already exists.' });
    }

    // ── 5. College validation ────────────────────────────────────────────
    const college = await College.findOne({ name: { $regex: new RegExp(`^${collegeName.trim()}$`, 'i') }, isActive: true });
    if (!college) {
      return res.status(400).json({ message: `College "${collegeName}" not found or is inactive.` });
    }

    // ── 6. Course validation ─────────────────────────────────────────────
    const course = await Course.findOne({ name: { $regex: new RegExp(`^${courseName.trim()}$`, 'i') }, isActive: true });
    if (!course) {
      return res.status(400).json({ message: `Course "${courseName}" not found or is inactive.` });
    }

    // ── 7. Create student record (without examCode/testId) ───────────────
    const student = await StudentPortal.create({
      fullName:             fullName.trim(),
      email:                email.toLowerCase().trim(),
      dob:                  new Date(dob),
      phoneNumber:          cleanPhone,
      collegeId:            college._id,
      location:             location.trim(),
      state:                state ? state.trim() : (college.state || ''),
      branch,
      highestQualification,
      aggregateMarks:       parseFloat(aggregateMarks),
      yearOfPassing:        parseInt(yearOfPassing, 10),
      courseId:             course._id,
      selectedInCampusDrive: selectedInCampusDrive || '',
      registrationDate:     new Date()
      // NOTE: examCode and testId will be set during login
    });

    // ── 8. Activity log ──────────────────────────────────────────────────
    await ActivityLog.create({
      studentId: student._id,
      collegeId: college._id,
      eventType: 'REGISTER',
      details:   { ipAddress: req.ip }
    });

    // ── 9. Return success (no JWT - student must login with exam code) ───
    return res.status(201).json({
      message: 'Registration successful. Please log in with your exam code.',
      student: {
        id:       student._id,
        fullName: student.fullName,
        email:    student.email
      }
    });

  } catch (error) {
    console.error('Student register error:', error);
    res.status(500).json({ message: 'Internal server error', error: error.message });
  }
};


/* ─────────────────────────────────────────────────────────────────────────
   LOGIN
   POST /api/student/auth/login

   Student logs in with email + examCode + collegeName.
   Triple-gate: code exists, matches student's college, within time window.
   Returns JWT + studentName so frontend can show "Welcome, [Name]".
───────────────────────────────────────────────────────────────────────── */
exports.login = async (req, res) => {
  try {
    const { email, examCode, collegeName } = req.body;

    if (!email || !examCode || !collegeName) {
      return res.status(400).json({ message: 'Email, exam code, and college name are required.' });
    }

    // ── 1. Find student by email ─────────────────────────────────────────
    const student = await StudentPortal.findOne({
      email: email.toLowerCase().trim()
    }).populate('courseId', 'name').populate('collegeId', 'name');

    if (!student) {
      return res.status(401).json({ message: 'No account found with this email address.' });
    }

    // ── 2. Verify college name matches student's registered college ──────
    if (student.collegeId.name.toLowerCase() !== collegeName.trim().toLowerCase()) {
      return res.status(401).json({ 
        message: 'The selected college does not match your registered college.' 
      });
    }

    // ── 3. Block if already submitted ────────────────────────────────────
    if (student.examState?.isSubmitted) {
      return res.status(403).json({
        message: 'Your exam has already been submitted. Thank you for participating.',
        isSubmitted: true
      });
    }

    // ── 4. Validate exam code and map to test ────────────────────────────
    const test = await Test.findOne({ examCode: examCode.trim().toUpperCase() }).populate('collegeId');
    if (!test) {
      return res.status(401).json({ message: 'Invalid exam code. Please check and try again.' });
    }

    // College must match student's college
    if (test.collegeId._id.toString() !== student.collegeId._id.toString()) {
      return res.status(401).json({ message: 'This exam code does not belong to your college.' });
    }

    // Time window check (using Date fields directly)
    const now = new Date();
    const windowStart = new Date(test.startTime);
    const windowEnd   = new Date(test.endTime);

    if (now < windowStart) {
      return res.status(401).json({
        message: `Exam has not started yet. It begins at ${windowStart.toLocaleString()}.`
      });
    }
    if (now > windowEnd) {
      return res.status(401).json({
        message: 'This exam slot has already ended.'
      });
    }

    // ── 5. Bind examCode + testId to student if not already set ──────────
    if (!student.examCode) {
      student.examCode = examCode.trim().toUpperCase();
      student.testId   = test._id;
      await student.save();
    }

    // ── 6. Activity log ───────────────────────────────────────────────────
    await ActivityLog.create({
      studentId: student._id,
      examCode:  examCode.trim().toUpperCase(),
      collegeId: student.collegeId._id,
      eventType: 'LOGIN',
      details:   { ipAddress: req.ip }
    });

    // ── 7. Issue JWT ──────────────────────────────────────────────────────
    const token = jwt.sign(
      { studentId: student._id, email: student.email, role: 'student' },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    // Populate testId for response
    await student.populate('testId');

    return res.status(200).json({
      message: 'Login successful.',
      token,
      student: {
        id:          student._id,
        fullName:    student.fullName,
        email:       student.email,
        collegeName: student.collegeId?.name,
        courseName:  student.courseId?.name,
        examCode:    student.examCode,
        testId:      student.testId?._id,
        examWindow: student.testId ? {
          date:      student.testId?.date,
          startTime: student.testId?.startTime,
          endTime:   student.testId?.endTime
        } : null,
        examState: student.examState,
        scores:    student.scores
      }
    });

  } catch (error) {
    console.error('Student login error:', error);
    res.status(500).json({ message: 'Internal server error', error: error.message });
  }
};


/* ─────────────────────────────────────────────────────────────────────────
   VALIDATE EXAM CODE
   POST /api/student/auth/validate-exam-code

   Validates an exam code for a registered student:
   - Checks if exam slot exists
   - Checks if current time is within exam window
   - Updates student record with examCode and testId if valid
───────────────────────────────────────────────────────────────────────── */
exports.validateExamCode = async (req, res) => {
  try {
    const { examCode } = req.body;
    const studentId = req.studentId;

    if (!examCode) {
      return res.status(400).json({ message: 'Exam code is required.' });
    }

    // Find student
    const student = await StudentPortal.findById(studentId);
    if (!student) {
      return res.status(404).json({ message: 'Student not found.' });
    }

    // Find exam slot
    const test = await Test.findOne({ examCode: examCode.trim() }).populate('collegeId');
    if (!test) {
      return res.status(400).json({
        valid: false,
        message: 'Invalid exam code. Please check and try again.'
      });
    }

    // Check if college matches student's college
    if (test.collegeId._id.toString() !== student.collegeId.toString()) {
      return res.status(400).json({
        valid: false,
        message: 'This exam code is for a different college. Please verify your exam code.'
      });
    }

    // Check if exam slot is within time window
    const now = new Date();
    const testDate = new Date(test.date);

    const parseTime = (timeStr, baseDate) => {
      const d = new Date(baseDate);
      const upper = timeStr.trim().toUpperCase();
      if (upper.includes('AM') || upper.includes('PM')) {
        const [time, modifier] = upper.split(' ');
        let [hours, minutes] = time.split(':').map(Number);
        if (modifier === 'PM' && hours !== 12) hours += 12;
        if (modifier === 'AM' && hours === 12) hours = 0;
        d.setHours(hours, minutes, 0, 0);
      } else {
        const [hours, minutes] = timeStr.trim().split(':').map(Number);
        d.setHours(hours, minutes, 0, 0);
      }
      return d;
    };

    const windowStart = parseTime(test.startTime, testDate);
    const windowEnd = parseTime(test.endTime, testDate);

    if (now < windowStart) {
      return res.status(400).json({
        valid: false,
        message: 'This exam slot has not started yet. Please wait until the scheduled time.'
      });
    }

    if (now > windowEnd) {
      return res.status(400).json({
        valid: false,
        message: 'This exam slot is no longer active or has already concluded. Please contact your coordinator.'
      });
    }

    // Update student record with exam code and test ID
    student.examCode = examCode.trim();
    student.testId = test._id;
    await student.save();

    return res.status(200).json({
      valid: true,
      testId: test._id,
      message: 'Exam code validated successfully.'
    });

  } catch (error) {
    console.error('Validate exam code error:', error);
    res.status(500).json({ message: 'Internal server error', error: error.message });
  }
};

/* ─────────────────────────────────────────────────────────────────────────
   GET CURRENT STUDENT INFO
   GET /api/student/auth/me

   Returns current student info from JWT token
───────────────────────────────────────────────────────────────────────── */
exports.getCurrentStudent = async (req, res) => {
  try {
    const studentId = req.studentId;
    
    const student = await StudentPortal.findById(studentId)
      .populate('collegeId', 'name')
      .populate('courseId', 'name')
      .populate('testId')
      .select('-__v');

    if (!student) {
      return res.status(404).json({ message: 'Student not found.' });
    }

    return res.status(200).json({
      student: {
        id:          student._id,
        fullName:    student.fullName,
        email:       student.email,
        collegeName: student.collegeId?.name,
        courseName:  student.courseId?.name,
        examCode:    student.examCode,
        examState:   student.examState,
        scores:      student.scores
      }
    });

  } catch (error) {
    console.error('Get current student error:', error);
    res.status(500).json({ message: 'Internal server error', error: error.message });
  }
};