const express = require('express');
const router = express.Router();
const {
  submitAttendance,
  getMyAttendanceHistory,
  monitorAttendance,
  getDateWiseSummary,
} = require('../controllers/attendanceController');
const { protect, requireAdmin, requireStudent } = require('../middleware/authMiddleware');

// Student-only attendance endpoints (strictly self-service, immutable after submit)
router.post('/mark', protect, requireStudent, submitAttendance);
router.get('/my-history', protect, requireStudent, getMyAttendanceHistory);

// Admin-only attendance monitoring endpoints
router.get('/admin/monitor', protect, requireAdmin, monitorAttendance);
router.get('/admin/date-summary', protect, requireAdmin, getDateWiseSummary);

module.exports = router;
