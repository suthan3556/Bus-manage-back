const express = require('express');
const router = express.Router();
const {
  getBusStops,
  createBusStop,
  updateBusStop,
  deleteBusStop,
} = require('../controllers/busStopController');
const { protect, requireAdmin } = require('../middleware/authMiddleware');

router.use(protect, requireAdmin);

router.route('/').get(getBusStops).post(createBusStop);
router.route('/:id').put(updateBusStop).delete(deleteBusStop);

module.exports = router;
