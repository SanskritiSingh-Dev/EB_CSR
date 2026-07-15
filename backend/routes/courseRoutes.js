const express = require('express');
const router = express.Router();
const courseController = require('../controllers/courseController');
const adminAuth = require('../middleware/adminAuth');

// Public route — students need active courses for registration
router.get('/public', courseController.getCourses);

// All other routes require admin auth
router.use(adminAuth);

router.post('/', courseController.createCourse);
router.get('/', courseController.getCourses);
router.put('/:id', courseController.updateCourse);
router.patch('/:id/toggle', courseController.toggleActive);

module.exports = router;
