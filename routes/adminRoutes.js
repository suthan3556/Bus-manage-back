const express = require('express');
const router = express.Router();
const {
  getDashboard,
  getAdminProfile,
  updateAdminProfile,
  getReports,
  exportAttendanceCsv,
  exportStudentsCsv,
  exportJsonBackup,
} = require('../controllers/adminController');
const { protect, requireAdmin } = require('../middleware/authMiddleware');

router.use(protect, requireAdmin);

router.get('/dashboard', getDashboard);
router.get('/profile', getAdminProfile);
router.put('/profile', updateAdminProfile);
router.get('/reports', getReports);
router.get('/export/attendance-csv', exportAttendanceCsv);
router.get('/export/students-csv', exportStudentsCsv);
router.get('/export/json-backup', exportJsonBackup);

module.exports = router;
