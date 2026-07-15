const express    = require('express');
const router     = express.Router();
const studentAuth = require('../middleware/studentAuth');
const examCtrl   = require('../controllers/studentExamController');

// All exam routes require a valid student JWT
router.use(studentAuth);

router.get('/',               examCtrl.getExam);        // fetch questions + timer anchor
router.get('/time-status',    examCtrl.getTimeStatus);  // lightweight re-sync (reconnect/focus)
router.post('/start',         examCtrl.startExam);      // mark exam started
router.post('/save-progress', examCtrl.saveProgress);   // save answer + advance question
router.post('/submit',        examCtrl.submitExam);     // final submission

module.exports = router;
