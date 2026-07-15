const csv = require('csv-parser');
const stream = require('stream');
const Question = require('../models/Question');
const Course = require('../models/Course');
const AdminLog = require('../models/AdminLog');

const VALID_TYPES = ['aptitude', 'logical', 'programming', 'frontend'];
const VALID_ANSWERS = ['A', 'B', 'C', 'D'];

exports.uploadQuestions = async (req, res) => {
  try {
    const { courseId } = req.body;

    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded.' });
    }
    if (!courseId) {
      return res.status(400).json({ message: 'courseId is required.' });
    }

    // Verify Course is active
    const course = await Course.findById(courseId);
    if (!course || !course.isActive) {
      return res.status(400).json({ message: 'Cannot upload questions: Selected course is inactive or not found.' });
    }

    // Delete existing questions for this course to replace them
    await Question.deleteMany({ courseId });

    const rows = [];
    const skipReasons = [];

    const bufferStream = new stream.PassThrough();
    bufferStream.end(req.file.buffer);

    await new Promise((resolve, reject) => {
      bufferStream
        .pipe(csv({
          mapHeaders: ({ header }) => header.replace(/^\uFEFF/, '').trim(), // strip BOM + whitespace
          mapValues:  ({ value })  => (value || '').trim(),
        }))
        .on('data', (data) => {
          rows.push(data);
        })
        .on('end', resolve)
        .on('error', reject);
    });

    const validDocs = [];
    let rowIndex = 1; // 1-based (header is row 0)

    for (const data of rows) {
      rowIndex++;
      const type          = (data.type || '').trim().toLowerCase();
      const question      = (data.question || '').trim();
      const optionA       = (data.optionA || '').trim();
      const optionB       = (data.optionB || '').trim();
      const optionC       = (data.optionC || '').trim();
      const optionD       = (data.optionD || '').trim();
      // Accept both "correctAnswer" and "correctAns" column names
      const correctAnswer = (data.correctAnswer || data.correctAns || '').trim().toUpperCase();

      // Validate type
      if (!VALID_TYPES.includes(type)) {
        skipReasons.push(`Row ${rowIndex}: invalid type "${data.type || ''}". Must be aptitude, logical, programming, or frontend.`);
        continue;
      }

      // Validate required fields
      if (!question || !optionA || !optionB || !optionC || !optionD) {
        skipReasons.push(`Row ${rowIndex}: one or more required fields (question, optionA-D) are empty.`);
        continue;
      }

      // Validate correctAnswer
      if (!VALID_ANSWERS.includes(correctAnswer)) {
        skipReasons.push(`Row ${rowIndex}: invalid correctAnswer "${data.correctAnswer || ''}". Must be A, B, C, or D.`);
        continue;
      }

      const doc = {
        courseId,
        type,
        question,
        optionA,
        optionB,
        optionC,
        optionD,
        correctAnswer
      };

      validDocs.push(doc);
    }

    let insertedCount = 0;
    if (validDocs.length > 0) {
      const inserted = await Question.insertMany(validDocs);
      insertedCount = inserted.length;
    }

    // Always log the upload attempt (success or all-skipped) so history is complete
    await AdminLog.create({
      adminEmail:   req.adminEmail,
      action:       'QUESTION_UPLOAD',
      targetEntity: 'Question',
      targetId:     courseId,
      changes: {
        count:       insertedCount,
        skipped:     skipReasons.length,
        courseId,
        courseName:  course.name,
        fileName:    req.file.originalname || '',
        status:      insertedCount > 0 ? 'Success' : 'Failed',
      },
      ipAddress: req.ip,
    });

    res.status(201).json({
      inserted: insertedCount,
      skipped: skipReasons.length,
      skipReasons,
      courseName: course.name,   // included so frontend can display it in the success message
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Internal server error', error: error.message });
  }
};

exports.getQuestionStats = async (req, res) => {
  try {
    const { courseId } = req.params;

    const counts = await Question.aggregate([
      { $match: { courseId: require('mongoose').Types.ObjectId.createFromHexString(courseId) } },
      { $group: { _id: '$type', count: { $sum: 1 } } }
    ]);

    const stats = { aptitude: 0, logical: 0, programming: 0, frontend: 0, total: 0 };
    for (const item of counts) {
      stats[item._id] = item.count;
      stats.total += item.count;
    }

    res.status(200).json(stats);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

/* ─────────────────────────────────────────────────────────────────────────
   UPLOAD HISTORY  —  GET /api/admin/questions/upload-history
   Returns all QUESTION_UPLOAD entries from AdminLog, newest first.
   Optionally filtered by ?courseId=<id>
───────────────────────────────────────────────────────────────────────── */
exports.getUploadHistory = async (req, res) => {
  try {
    const { courseId } = req.query;
    const filter = { action: 'QUESTION_UPLOAD' };
    if (courseId) filter.targetId = courseId;

    const logs = await AdminLog.find(filter)
      .sort({ createdAt: -1 })
      .limit(200)           // cap — no one needs more than 200 upload rows
      .lean();

    const history = logs.map(log => ({
      id:         log._id,
      timestamp:  log.createdAt,
      course:     log.changes?.courseName  || '',
      courseId:   log.changes?.courseId    || log.targetId,
      fileName:   log.changes?.fileName    || '',
      inserted:   log.changes?.count       ?? 0,
      skipped:    log.changes?.skipped     ?? 0,
      status:     log.changes?.status      || (log.changes?.count > 0 ? 'Success' : 'Failed'),
      adminEmail: log.adminEmail,
    }));

    res.status(200).json({ history });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Internal server error' });
  }
};
