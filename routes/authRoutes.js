const express = require('express');
const router = express.Router();
const {
  adminLogin,
  studentLogin,
  getMe,
  changePassword,
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

router.post('/admin/login', adminLogin);
router.post('/student/login', studentLogin);
router.get('/me', protect, getMe);
router.put('/change-password', protect, changePassword);

module.exports = router;
