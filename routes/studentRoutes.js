const express = require('express');
const router = express.Router();
const {
  getStudents,
  getStudentById,
  createStudent,
  updateStudent,
  resetStudentPassword,
  toggleStudentStatus,
  deleteStudent,
} = require('../controllers/studentController');
const { protect, requireAdmin } = require('../middleware/authMiddleware');

router.use(protect, requireAdmin);

router.route('/').get(getStudents).post(createStudent);
router.route('/:id').get(getStudentById).put(updateStudent).delete(deleteStudent);
router.put('/:id/reset-password', resetStudentPassword);
router.patch('/:id/status', toggleStudentStatus);

module.exports = router;
