const express = require('express');
const router = express.Router();
const {
  getDashboard,
  getMyProfile,
  getMyBusDetails,
  getAvailableStops,
} = require('../controllers/portalController');
const { protect, requireStudent } = require('../middleware/authMiddleware');

router.use(protect, requireStudent);

router.get('/dashboard', getDashboard);
router.get('/profile', getMyProfile);
router.get('/bus-details', getMyBusDetails);
router.get('/stops', getAvailableStops);

module.exports = router;
