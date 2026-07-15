const express = require('express');
const router = express.Router();
const examController = require('../controllers/examController');
const adminAuth = require('../middleware/adminAuth');

router.use(adminAuth);

router.get('/', examController.getScheduledExams);
router.get('/attendance', examController.getAttendance);
router.post('/schedule', examController.scheduleTest);
router.put('/:id', examController.updateExam);

module.exports = router;
