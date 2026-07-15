const express = require('express');
const router = express.Router();
const collegeController = require('../controllers/collegeController');
const adminAuth = require('../middleware/adminAuth');

// Public endpoint — no admin auth (used by student registration autocomplete)
router.get('/public', collegeController.getCollegesPublic);

router.use(adminAuth);

router.post('/', collegeController.createCollege);
router.get('/', collegeController.getColleges);
router.put('/:id', collegeController.updateCollege);
router.patch('/:id/toggle', collegeController.toggleActive);

module.exports = router;
