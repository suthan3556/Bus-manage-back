const Bus = require('../models/Bus');
const BusStop = require('../models/BusStop');
const Settings = require('../models/Settings');
const Student = require('../models/Student');
const { DEFAULT_BUS_NUMBER } = require('../config/constants');

const getSettings = async (req, res, next) => {
  try {
    let [settings, bus, busStops, assignedCount] = await Promise.all([
      Settings.findOne({ key: 'global' }).lean(),
      Bus.findOne({ busNumber: DEFAULT_BUS_NUMBER }).lean(),
      BusStop.find({ busNumber: DEFAULT_BUS_NUMBER }).sort({ sequence: 1 }).lean(),
      Student.countDocuments({ busNumber: DEFAULT_BUS_NUMBER, isActive: true }),
    ]);

    if (!settings) {
      settings = await Settings.create({
        key: 'global',
        collegeName: 'VCET College',
        busNumber: DEFAULT_BUS_NUMBER,
      });
    }

    if (!bus) {
      bus = await Bus.create({
        busNumber: DEFAULT_BUS_NUMBER,
        collegeName: 'VCET College',
      });
    }

    res.json({
      success: true,
      data: {
        settings,
        bus,
        busStops,
        assignedCount,
      },
    });
  } catch (error) {
    next(error);
  }
};

const updateBusDetails = async (req, res, next) => {
  try {
    const {
      collegeName,
      registrationNumber,
      routeName,
      capacity,
      driverName,
      driverPhone,
      driverLicense,
      departureTime,
      returnTime,
      status,
    } = req.body;

    let bus = await Bus.findOne({ busNumber: DEFAULT_BUS_NUMBER });
    if (!bus) {
      bus = new Bus({ busNumber: DEFAULT_BUS_NUMBER });
    }

    if (collegeName !== undefined) bus.collegeName = String(collegeName).trim();
    if (registrationNumber !== undefined) bus.registrationNumber = String(registrationNumber).trim();
    if (routeName !== undefined) bus.routeName = String(routeName).trim();
    if (driverName !== undefined) bus.driverName = String(driverName).trim();
    if (driverPhone !== undefined) bus.driverPhone = String(driverPhone).trim();
    if (driverLicense !== undefined) bus.driverLicense = String(driverLicense).trim();
    if (departureTime !== undefined) bus.departureTime = String(departureTime).trim();
    if (returnTime !== undefined) bus.returnTime = String(returnTime).trim();
    if (status && ['Active', 'Maintenance', 'Inactive'].includes(status)) bus.status = status;

    if (capacity !== undefined) {
      const cap = Number(capacity);
      if (!Number.isFinite(cap) || cap < 1 || cap > 200) {
        return res.status(400).json({
          success: false,
          message: 'Bus capacity must be between 1 and 200 seats.',
        });
      }
      bus.capacity = Math.floor(cap);
    }

    await bus.save();

    res.json({
      success: true,
      message: 'Bus and driver details updated successfully.',
      data: bus,
    });
  } catch (error) {
    next(error);
  }
};

const updateSystemSettings = async (req, res, next) => {
  try {
    const {
      collegeName,
      academicYear,
      attendanceWindowStart,
      attendanceWindowEnd,
      notifications,
    } = req.body;

    let settings = await Settings.findOne({ key: 'global' });
    if (!settings) {
      settings = new Settings({ key: 'global', busNumber: DEFAULT_BUS_NUMBER });
    }

    if (collegeName !== undefined) settings.collegeName = String(collegeName).trim();
    if (academicYear !== undefined) settings.academicYear = String(academicYear).trim();
    if (attendanceWindowStart !== undefined) {
      settings.attendanceWindowStart = String(attendanceWindowStart).trim();
    }
    if (attendanceWindowEnd !== undefined) {
      settings.attendanceWindowEnd = String(attendanceWindowEnd).trim();
    }

    if (notifications && typeof notifications === 'object') {
      settings.notifications = {
        emailAlerts: Boolean(notifications.emailAlerts),
        newRequestAlert: Boolean(notifications.newRequestAlert),
        attendanceSummaryAlert: Boolean(notifications.attendanceSummaryAlert),
        stopChangeAlert: Boolean(notifications.stopChangeAlert),
      };
    }

    settings.updatedBy = req.user._id;
    await settings.save();

    res.json({
      success: true,
      message: 'System settings updated successfully.',
      data: settings,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSettings,
  updateBusDetails,
  updateSystemSettings,
};
