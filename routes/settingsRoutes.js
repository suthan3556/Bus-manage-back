const express = require('express');
const router = express.Router();
const {
  getSettings,
  updateBusDetails,
  updateSystemSettings,
} = require('../controllers/settingsController');
const { protect, requireAdmin } = require('../middleware/authMiddleware');

router.use(protect, requireAdmin);

router.get('/', getSettings);
router.put('/bus', updateBusDetails);
router.put('/system', updateSystemSettings);

module.exports = router;
