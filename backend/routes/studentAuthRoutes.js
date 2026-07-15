const express = require('express');
const router  = express.Router();
const studentAuthController = require('../controllers/studentAuthController');
const studentAuth = require('../middleware/studentAuth');

// Public routes — no JWT required
router.post('/register', studentAuthController.register);
router.post('/login',    studentAuthController.login);

// Protected routes — JWT required
router.get('/me', studentAuth, studentAuthController.getCurrentStudent);
router.post('/validate-exam-code', studentAuth, studentAuthController.validateExamCode);

module.exports = router;
