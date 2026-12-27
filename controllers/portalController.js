const Bus = require('../models/Bus');
const BusStop = require('../models/BusStop');
const Student = require('../models/Student');
const { getStudentDashboardData } = require('../services/dashboardService');

const getDashboard = async (req, res, next) => {
  try {
    const data = await getStudentDashboardData(req.user._id);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const getMyProfile = async (req, res, next) => {
  try {
    const student = await Student.findById(req.user._id)
      .select('-password')
      .populate('assignedBusStop')
      .lean();
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }
    const bus = await Bus.findOne({ busNumber: student.busNumber }).lean();
    const stops = await BusStop.find({ busNumber: student.busNumber, isActive: true })
      .select('name sequence pickupTime landmark')
      .sort({ sequence: 1 })
      .lean();

    res.json({
      success: true,
      data: {
        student,
        bus,
        busStops: stops,
      },
    });
  } catch (error) {
    next(error);
  }
};

const getMyBusDetails = async (req, res, next) => {
  try {
    const student = await Student.findById(req.user._id)
      .select('busNumber assignedBusStop')
      .populate('assignedBusStop')
      .lean();
    const [bus, stops] = await Promise.all([
      Bus.findOne({ busNumber: student.busNumber }).lean(),
      BusStop.find({ busNumber: student.busNumber, isActive: true })
        .select('name sequence pickupTime landmark')
        .sort({ sequence: 1 })
        .lean(),
    ]);

    res.json({
      success: true,
      data: {
        bus,
        assignedBusStop: student.assignedBusStop,
        busStops: stops,
      },
    });
  } catch (error) {
    next(error);
  }
};

const getAvailableStops = async (req, res, next) => {
  try {
    const stops = await BusStop.find({ busNumber: req.user.busNumber, isActive: true })
      .select('name sequence pickupTime landmark')
      .sort({ sequence: 1 })
      .lean();
    res.json({
      success: true,
      data: stops,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getDashboard,
  getMyProfile,
  getMyBusDetails,
  getAvailableStops,
};
