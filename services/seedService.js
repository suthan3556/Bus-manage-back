const Admin = require('../models/Admin');
const Bus = require('../models/Bus');
const BusStop = require('../models/BusStop');
const Settings = require('../models/Settings');

const DEFAULT_BUS_STOPS = [
  { stopName: 'Thuvakudi', stopSequence: 1, allowedRadius: 150, estimatedTime: '' },
  { stopName: 'BHEL', stopSequence: 2, allowedRadius: 150, estimatedTime: '' },
  { stopName: 'Palpannai', stopSequence: 3, allowedRadius: 150, estimatedTime: '' },
  { stopName: 'Thillai Nagar', stopSequence: 4, allowedRadius: 150, estimatedTime: '' },
  { stopName: 'College', stopSequence: 5, allowedRadius: 150, estimatedTime: '' },
];

/**
 * Ensures the default E46 bus, five bus stops (without invented GPS coordinates),
 * default settings, and initial Admin account exist.
 * Intentionally does NOT seed fake student records.
 */
const ensureDefaults = async () => {
  const results = {
    adminCreated: false,
    busCreated: false,
    stopsCreated: 0,
    settingsCreated: false,
  };

  // 1. Default Settings
  const existingSettings = await Settings.findOne({ key: 'default' });
  if (!existingSettings) {
    await Settings.create({
      key: 'default',
      institutionName: 'VCET College',
      busNumber: 'E46',
      academicYear: '2026-2027',
      defaultGpsRadius: 150,
      maxGpsAccuracyMeters: 500,
      attendanceTimeWindowEnabled: false,
      attendanceStartTime: '06:00',
      attendanceEndTime: '20:00',
      timezone: process.env.TIMEZONE || 'Asia/Kolkata',
    });
    results.settingsCreated = true;
  }

  // 2. Default Bus E46
  const existingBus = await Bus.findOne({ busNumber: 'E46' });
  if (!existingBus) {
    await Bus.create({
      busNumber: 'E46',
      busName: 'VCET College Bus E46',
      routeName: 'Thuvakudi - BHEL - Palpannai - Thillai Nagar - College',
      capacity: 60,
      driverName: '',
      driverPhone: '',
      driverLicense: '',
      conductorName: '',
      conductorPhone: '',
      morningStartTime: '07:15',
      eveningStartTime: '16:45',
      status: 'Active',
    });
    results.busCreated = true;
  }

  // 3. Five Default Bus Stops (GPS coordinates intentionally null until Admin configures them)
  for (const stopData of DEFAULT_BUS_STOPS) {
    const existingStop = await BusStop.findOne({ stopName: stopData.stopName });
    if (!existingStop) {
      await BusStop.create({
        stopName: stopData.stopName,
        stopSequence: stopData.stopSequence,
        busNumber: 'E46',
        latitude: null,
        longitude: null,
        allowedRadius: stopData.allowedRadius,
        landmark: '',
        estimatedTime: stopData.estimatedTime,
        isActive: true,
      });
      results.stopsCreated += 1;
    }
  }

  // 4. Default Admin Account (only if no admin exists yet)
  const adminCount = await Admin.countDocuments();
  if (adminCount === 0) {
    await Admin.create({
      name: process.env.ADMIN_DEFAULT_NAME || 'VCET Transport Admin',
      username: (process.env.ADMIN_DEFAULT_USERNAME || 'admin').toLowerCase(),
      email: (process.env.ADMIN_DEFAULT_EMAIL || 'admin@vcet.edu.in').toLowerCase(),
      password: process.env.ADMIN_DEFAULT_PASSWORD || 'Admin@1234',
      department: 'Transport Office',
      designation: 'Bus Transport Coordinator',
    });
    results.adminCreated = true;
  }

  return results;
};

module.exports = {
  DEFAULT_BUS_STOPS,
  ensureDefaults,
};
