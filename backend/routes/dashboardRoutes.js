const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboardController');
const adminAuth = require('../middleware/adminAuth');

router.use(adminAuth);

router.get('/overview', dashboardController.getOverviewStats);
router.get('/locations', dashboardController.getLocations);
router.get('/colleges', dashboardController.getCollegesList);
router.get('/colleges/:collegeId/students', dashboardController.getCollegeStudentStats);
router.get('/colleges/:collegeId/export', dashboardController.exportCollegeStudentsCSV);
router.post('/seed', dashboardController.seedData);

module.exports = router;
