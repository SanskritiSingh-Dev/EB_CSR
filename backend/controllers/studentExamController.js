const mongoose = require('mongoose');
const StudentPortal = require('../models/StudentPortal');
const Question = require('../models/Question');
const Result = require('../models/Result');
const ActivityLog = require('../models/ActivityLog');
const Test = require('../models/Test');

/* ─────────────────────────────────────────────────────────────────────────
   HELPER — Section-balanced shuffle (Fisher-Yates per section)
   Guarantees jumbling runs isolated across each question type so the
   section distribution is preserved (spec §3 "Section-Balanced Jumbling").
───────────────────────────────────────────────────────────────────────── */
function fisherYates(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function sectionBalancedJumble(questions) {
  const sections = { aptitude: [], logical: [], programming: [], frontend: [] };
  for (const q of questions) {
    if (sections[q.type]) sections[q.type].push(q._id);
  }
  return [
    ...fisherYates(sections.aptitude),
    ...fisherYates(sections.logical),
    ...fisherYates(sections.programming),
    ...fisherYates(sections.frontend)
  ];
}

/* ─────────────────────────────────────────────────────────────────────────
   HELPER — Resolve slot end time for a student
   Returns { slotEndTime: Date|null, slotStartTime: Date|null }
   Looks up the Test document linked to the student's testId.
   Falls back gracefully if testId is not yet set.
───────────────────────────────────────────────────────────────────────── */
async function resolveSlotTimes(student) {
  if (!student.testId) return { slotEndTime: null, slotStartTime: null };
  try {
    const test = await Test.findById(student.testId).lean();
    if (!test) return { slotEndTime: null, slotStartTime: null };
    return {
      slotStartTime: test.startTime ? new Date(test.startTime) : null,
      slotEndTime:   test.endTime   ? new Date(test.endTime)   : null,
    };
  } catch {
    return { slotEndTime: null, slotStartTime: null };
  }
}


const OPTION_INDEX = { A: 0, B: 1, C: 2, D: 3 };

/* ─────────────────────────────────────────────────────────────────────────
   GET EXAM  —  GET /api/student/exam
   Returns the student's jumbled question list (no correct answers).
   On first call: generates + persists the jumbled order and blank answers.
   On re-login:   returns the previously stored order (resume support).
───────────────────────────────────────────────────────────────────────── */
exports.getExam = async (req, res) => {
  try {
    const student = await StudentPortal.findById(req.studentId);
    if (!student) return res.status(404).json({ message: 'Student not found.' });

    if (student.examState.isSubmitted) {
      return res.status(403).json({ message: 'Exam already submitted.', isSubmitted: true });
    }

    // ── Resolve slot times for timer sync ───────────────────────────────
    const { slotEndTime, slotStartTime } = await resolveSlotTimes(student);
    const serverNow = new Date();

    // ── Already has a jumbled order (resume) ────────────────────────────
    if (student.examState.jumbledQuestionIds?.length > 0) {
      const questions = await Question.find({
        _id: { $in: student.examState.jumbledQuestionIds }
      }).select('-correctAnswer').lean();

      // Re-sort by the stored order
      const idMap = new Map(questions.map(q => [q._id.toString(), q]));
      const ordered = student.examState.jumbledQuestionIds
        .map(id => idMap.get(id.toString()))
        .filter(Boolean);

      return res.status(200).json({
        questions: ordered,
        examState: student.examState,
        currentQuestionIndex: student.examState.currentQuestionIndex,
        serverNow:     serverNow.toISOString(),
        slotEndTime:   slotEndTime   ? slotEndTime.toISOString()   : null,
        slotStartTime: slotStartTime ? slotStartTime.toISOString() : null,
      });
    }

    // ── First load — fetch, jumble, persist ─────────────────────────────
    const allQuestions = await Question.find({ courseId: student.courseId }).lean();
    if (!allQuestions.length) {
      return res.status(404).json({ message: 'No questions found for this course. Please contact the administrator.' });
    }

    const jumbledIds = sectionBalancedJumble(allQuestions);

    // Build blank answer slots
    const blankAnswers = jumbledIds.map(qId => ({
      questionId:          qId,
      selectedOptionIndex: null,
      timeSpentInSeconds:  0
    }));

    student.examState.jumbledQuestionIds = jumbledIds;
    student.examState.answers            = blankAnswers;
    await student.save();

    // Fetch questions in jumbled order, strip correct answer
    const questions = await Question.find({
      _id: { $in: jumbledIds }
    }).select('-correctAnswer').lean();

    const idMap = new Map(questions.map(q => [q._id.toString(), q]));
    const ordered = jumbledIds.map(id => idMap.get(id.toString())).filter(Boolean);

    return res.status(200).json({
      questions: ordered,
      examState: student.examState,
      currentQuestionIndex: 0,
      serverNow:     serverNow.toISOString(),
      slotEndTime:   slotEndTime   ? slotEndTime.toISOString()   : null,
      slotStartTime: slotStartTime ? slotStartTime.toISOString() : null,
    });

  } catch (error) {
    console.error('getExam error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

/* ─────────────────────────────────────────────────────────────────────────
   START EXAM  —  POST /api/student/exam/start
   Marks isStarted=true, records startedAt timestamp.
   Idempotent — safe to call again on resume.
───────────────────────────────────────────────────────────────────────── */
exports.startExam = async (req, res) => {
  try {
    const student = await StudentPortal.findById(req.studentId);
    if (!student) return res.status(404).json({ message: 'Student not found.' });

    if (student.examState.isSubmitted) {
      return res.status(403).json({ message: 'Exam already submitted.', isSubmitted: true });
    }

    // Only set startedAt on the very first start
    if (!student.examState.isStarted) {
      student.examState.isStarted               = true;
      student.examState.startedAt               = new Date();
      student.examState.currentQuestionStartTime = new Date();
      await student.save();

      await ActivityLog.create({
        studentId: student._id,
        examCode:  student.examCode,
        collegeId: student.collegeId,
        eventType: 'START_EXAM',
        details:   { ipAddress: req.ip }
      });
    }

    return res.status(200).json({
      message: 'Exam started.',
      startedAt: student.examState.startedAt,
      currentQuestionIndex: student.examState.currentQuestionIndex
    });

  } catch (error) {
    console.error('startExam error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

/* ─────────────────────────────────────────────────────────────────────────
   SAVE PROGRESS  —  POST /api/student/exam/save-progress
   Called every time:
     • student answers a question (per-question timer fires or Next clicked)
     • tab-switch violation fires
   Body: { questionId, selectedOptionIndex, timeSpentInSeconds, currentQuestionIndex, tabSwitch? }
───────────────────────────────────────────────────────────────────────── */
exports.saveProgress = async (req, res) => {
  try {
    const {
      questionId,
      selectedOptionIndex,
      timeSpentInSeconds,
      currentQuestionIndex,
      tabSwitch = false
    } = req.body;

    const student = await StudentPortal.findById(req.studentId);
    if (!student) return res.status(404).json({ message: 'Student not found.' });

    if (student.examState.isSubmitted) {
      return res.status(403).json({ message: 'Exam already submitted.', isSubmitted: true });
    }

    // Update the specific answer in the answers array
    if (questionId) {
      const answerEntry = student.examState.answers.find(
        a => a.questionId.toString() === questionId.toString()
      );
      if (answerEntry) {
        if (selectedOptionIndex !== undefined && selectedOptionIndex !== null) {
          answerEntry.selectedOptionIndex = selectedOptionIndex;
        }
        if (timeSpentInSeconds !== undefined) {
          answerEntry.timeSpentInSeconds = timeSpentInSeconds;
        }
      }

      await ActivityLog.create({
        studentId: student._id,
        examCode:  student.examCode,
        collegeId: student.collegeId,
        eventType: 'ANSWER_SAVED',
        details: {
          questionId:     new mongoose.Types.ObjectId(questionId),
          selectedOption: selectedOptionIndex ?? null,
          ipAddress:      req.ip
        }
      });
    }

    // Advance current question pointer
    if (currentQuestionIndex !== undefined) {
      student.examState.currentQuestionIndex     = currentQuestionIndex;
      student.examState.currentQuestionStartTime = new Date();
    }

    // Tab-switch violation
    if (tabSwitch) {
      student.examState.tabSwitchViolations = (student.examState.tabSwitchViolations || 0) + 1;

      await ActivityLog.create({
        studentId: student._id,
        examCode:  student.examCode,
        collegeId: student.collegeId,
        eventType: 'TAB_SWITCH',
        details: {
          violationCount: student.examState.tabSwitchViolations,
          ipAddress:      req.ip
        }
      });
    }

    student.examState.lastSavedAt = new Date();
    await student.save();

    return res.status(200).json({
      message: 'Progress saved.',
      tabSwitchViolations: student.examState.tabSwitchViolations
    });

  } catch (error) {
    console.error('saveProgress error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

/* ─────────────────────────────────────────────────────────────────────────
   SUBMIT EXAM  —  POST /api/student/exam/submit
   Body: { autoSubmitted: boolean }

   1. Load full questions with correctAnswer
   2. Score per section (aptitude, logical, programming, frontend)
   3. Write Result document
   4. Mark student.examState.isSubmitted = true, store scores
───────────────────────────────────────────────────────────────────────── */
exports.submitExam = async (req, res) => {
  try {
    const { autoSubmitted = false } = req.body;

    const student = await StudentPortal.findById(req.studentId);
    if (!student) return res.status(404).json({ message: 'Student not found.' });

    // Idempotent — already submitted
    if (student.examState.isSubmitted) {
      return res.status(200).json({
        message: 'Exam already submitted.',
        isSubmitted: true,
        scores: student.scores
      });
    }

    // ── Fetch questions with correct answers ─────────────────────────────
    const questionIds = student.examState.jumbledQuestionIds;
    const questions   = await Question.find({ _id: { $in: questionIds } }).lean();
    const qMap        = new Map(questions.map(q => [q._id.toString(), q]));

    // ── Score ─────────────────────────────────────────────────────────────
    const sectionScores = { aptitude: 0, logical: 0, programming: 0, frontend: 0 };
    const resultAnswers = [];

    for (const ans of student.examState.answers) {
      const q = qMap.get(ans.questionId.toString());
      if (!q) continue;

      const correctIndex = OPTION_INDEX[q.correctAnswer];
      const isCorrect    = ans.selectedOptionIndex !== null && ans.selectedOptionIndex === correctIndex;

      if (isCorrect) sectionScores[q.type] = (sectionScores[q.type] || 0) + 1;

      resultAnswers.push({
        questionId:          ans.questionId,
        selectedOptionIndex: ans.selectedOptionIndex,
        isCorrect,
        timeSpentInSeconds:  ans.timeSpentInSeconds
      });
    }

    const totalMarks = Object.values(sectionScores).reduce((a, b) => a + b, 0);

    // ── Persist Result ───────────────────────────────────────────────────
    const result = await Result.create({
      studentId:     student._id,
      testId:        student.testId,
      answers:       resultAnswers,
      aptitudeScore: sectionScores.aptitude,
      logicalScore:  sectionScores.logical,
      technicalScore:sectionScores.programming,
      frontendScore: sectionScores.frontend,
      totalMarks,
      csrScore:      totalMarks,
      submittedAt:   new Date(),
      autoSubmitted
    });

    // ── Update student record ────────────────────────────────────────────
    student.examState.isSubmitted  = true;
    student.examState.lastSavedAt  = new Date();
    student.scores = {
      aptitudeScore:  sectionScores.aptitude,
      logicalScore:   sectionScores.logical,
      technicalScore: sectionScores.programming,
      frontendScore:  sectionScores.frontend,
      csrTotalScore:  totalMarks
    };
    await student.save();

    // ── Activity log ─────────────────────────────────────────────────────
    await ActivityLog.create({
      studentId: student._id,
      examCode:  student.examCode,
      collegeId: student.collegeId,
      eventType: autoSubmitted ? 'AUTO_SUBMIT' : 'MANUAL_SUBMIT',
      details:   { ipAddress: req.ip }
    });

    return res.status(200).json({
      message: 'Exam submitted successfully.',
      scores: student.scores,
      resultId: result._id
    });

  } catch (error) {
    console.error('submitExam error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

/* ─────────────────────────────────────────────────────────────────────────
   TIME STATUS  —  GET /api/student/exam/time-status
   Lightweight endpoint called on page focus/reconnect for re-sync.
   Returns the server's current UTC time and the slot's absolute end time
   so the frontend can recompute remainingSeconds without any ambiguity.

   Response shape:
   {
     serverNow:    "2025-01-15T09:30:00.000Z",   // current server time (ISO)
     slotEndTime:  "2025-01-15T10:30:00.000Z",   // absolute deadline (ISO)
     slotStartTime:"2025-01-15T09:00:00.000Z",   // slot open time (ISO)
     remainingMs:  3600000,                       // convenience: endTime - now (ms)
     isExpired:    false                          // true when slot already ended
   }
───────────────────────────────────────────────────────────────────────── */
exports.getTimeStatus = async (req, res) => {
  try {
    const student = await StudentPortal.findById(req.studentId)
      .select('testId examState scores')
      .lean();
    if (!student) return res.status(404).json({ message: 'Student not found.' });

    // Already submitted → tell the client immediately
    if (student.examState?.isSubmitted) {
      return res.status(200).json({
        isSubmitted:  true,
        serverNow:    new Date().toISOString(),
        slotEndTime:  null,
        slotStartTime:null,
        remainingMs:  0,
        isExpired:    true,
      });
    }

    const { slotEndTime, slotStartTime } = await resolveSlotTimes(student);
    const serverNow  = new Date();
    const remainingMs = slotEndTime
      ? Math.max(0, slotEndTime.getTime() - serverNow.getTime())
      : null;

    return res.status(200).json({
      isSubmitted:   false,
      serverNow:     serverNow.toISOString(),
      slotEndTime:   slotEndTime   ? slotEndTime.toISOString()   : null,
      slotStartTime: slotStartTime ? slotStartTime.toISOString() : null,
      remainingMs,
      isExpired:     slotEndTime ? serverNow > slotEndTime : false,
    });
  } catch (error) {
    console.error('getTimeStatus error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};
