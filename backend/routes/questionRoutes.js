const express = require('express');
const router = express.Router();
const questionController = require('../controllers/questionController');
const adminAuth = require('../middleware/adminAuth');
const upload = require('../middleware/upload');

router.use(adminAuth);

router.post('/upload', upload.single('file'), questionController.uploadQuestions);
router.get('/upload-history', questionController.getUploadHistory);
router.get('/stats/:courseId', questionController.getQuestionStats);

module.exports = router;
