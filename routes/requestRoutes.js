const express = require('express');
const router = express.Router();
const {
  createRequest,
  getMyRequests,
  getAllRequests,
  reviewRequest,
} = require('../controllers/requestController');
const { protect, requireAdmin, requireStudent } = require('../middleware/authMiddleware');

// Student endpoints
router.post('/', protect, requireStudent, createRequest);
router.get('/my', protect, requireStudent, getMyRequests);

// Admin endpoints
router.get('/admin/all', protect, requireAdmin, getAllRequests);
router.patch('/admin/:id/review', protect, requireAdmin, reviewRequest);

module.exports = router;
