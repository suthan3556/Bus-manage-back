const Admin = require('../models/Admin');
const Student = require('../models/Student');
const Bus = require('../models/Bus');
const BusStop = require('../models/BusStop');
const Attendance = require('../models/Attendance');
const Request = require('../models/Request');
const Settings = require('../models/Settings');
const { getAdminDashboardData } = require('../services/dashboardService');
const { isValidDateString, getTodayDateString } = require('../utils/dateUtils');
const { buildCsv } = require('../utils/csvExport');
const { DEFAULT_BUS_NUMBER } = require('../config/constants');

const getDashboard = async (req, res, next) => {
  try {
    const requestedDate = req.query.date;
    const date = requestedDate && isValidDateString(requestedDate)
      ? requestedDate
      : getTodayDateString();
    const data = await getAdminDashboardData(date);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const getAdminProfile = async (req, res) => {
  res.json({ success: true, data: req.user });
};

const updateAdminProfile = async (req, res, next) => {
  try {
    const { name, email, phone, designation } = req.body;
    const admin = await Admin.findById(req.user._id);
    if (!admin) {
      return res.status(404).json({ success: false, message: 'Admin account not found.' });
    }

    if (name !== undefined && String(name).trim()) admin.name = String(name).trim();
    if (email !== undefined && String(email).trim()) admin.email = String(email).toLowerCase().trim();
    if (phone !== undefined) admin.phone = String(phone).trim();
    if (designation !== undefined) admin.designation = String(designation).trim();

    await admin.save();

    res.json({
      success: true,
      message: 'Admin profile updated successfully.',
      data: {
        _id: admin._id,
        name: admin.name,
        email: admin.email,
        phone: admin.phone,
        designation: admin.designation,
        role: admin.role,
        lastLoginAt: admin.lastLoginAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

const getReports = async (req, res, next) => {
  try {
    const today = getTodayDateString();
    const startDate = req.query.startDate && isValidDateString(req.query.startDate)
      ? req.query.startDate
      : today;
    const endDate = req.query.endDate && isValidDateString(req.query.endDate)
      ? req.query.endDate
      : today;

    if (startDate > endDate) {
      return res.status(400).json({
        success: false,
        message: 'Start date cannot be after end date.',
      });
    }

    const filter = {
      busNumber: DEFAULT_BUS_NUMBER,
      attendanceDate: { $gte: startDate, $lte: endDate },
    };
    if (req.query.busStopId) {
      filter.busStopId = req.query.busStopId;
    }

    const [records, activeStudents, stops] = await Promise.all([
      Attendance.find(filter)
        .populate('studentId', 'name registerNumber department year')
        .populate('busStopId', 'name sequence')
        .sort({ attendanceDate: -1, markedAt: -1 })
        .lean(),
      Student.countDocuments({ busNumber: DEFAULT_BUS_NUMBER, isActive: true }),
      BusStop.find({ busNumber: DEFAULT_BUS_NUMBER }).sort({ sequence: 1 }).lean(),
    ]);

    // Group by date
    const dateMap = new Map();
    const stopMap = new Map(
      stops.map((s) => [String(s._id), { _id: s._id, name: s.name, sequence: s.sequence, presentCount: 0 }])
    );

    for (const r of records) {
      const dateEntry = dateMap.get(r.attendanceDate) || {
        date: r.attendanceDate,
        presentCount: 0,
        notMarkedCount: activeStudents,
        percentage: 0,
      };
      dateEntry.presentCount += 1;
      dateEntry.notMarkedCount = Math.max(activeStudents - dateEntry.presentCount, 0);
      dateEntry.percentage =
        activeStudents > 0
          ? Math.round((dateEntry.presentCount / activeStudents) * 1000) / 10
          : 0;
      dateMap.set(r.attendanceDate, dateEntry);

      const stopKey = String(r.busStopId?._id || r.busStopId);
      if (stopMap.has(stopKey)) {
        stopMap.get(stopKey).presentCount += 1;
      }
    }

    const dailySummary = Array.from(dateMap.values()).sort((a, b) =>
      b.date.localeCompare(a.date)
    );
    const stopSummary = Array.from(stopMap.values());

    res.json({
      success: true,
      data: {
        startDate,
        endDate,
        busNumber: DEFAULT_BUS_NUMBER,
        activeStudents,
        totalRecords: records.length,
        uniqueDays: dailySummary.length,
        dailySummary,
        stopSummary,
        records,
      },
    });
  } catch (error) {
    next(error);
  }
};

const exportAttendanceCsv = async (req, res, next) => {
  try {
    const filter = { busNumber: DEFAULT_BUS_NUMBER };
    if (req.query.date && isValidDateString(req.query.date)) {
      filter.attendanceDate = req.query.date;
    } else if (req.query.startDate || req.query.endDate) {
      filter.attendanceDate = {};
      if (req.query.startDate && isValidDateString(req.query.startDate)) {
        filter.attendanceDate.$gte = req.query.startDate;
      }
      if (req.query.endDate && isValidDateString(req.query.endDate)) {
        filter.attendanceDate.$lte = req.query.endDate;
      }
      if (Object.keys(filter.attendanceDate).length === 0) {
        delete filter.attendanceDate;
      }
    }
    if (req.query.busStopId) {
      filter.busStopId = req.query.busStopId;
    }

    const records = await Attendance.find(filter)
      .populate('studentId', 'name registerNumber department year phone')
      .populate('busStopId', 'name sequence')
      .sort({ attendanceDate: -1, markedAt: -1 })
      .lean();

    const csv = buildCsv(
      [
        { label: 'Date', key: 'attendanceDate' },
        { label: 'Register Number', key: 'registerNumber' },
        { label: 'Student Name', accessor: (r) => r.studentId?.name || '' },
        { label: 'Department', accessor: (r) => r.studentId?.department || '' },
        { label: 'Year', accessor: (r) => r.studentId?.year || '' },
        { label: 'Bus Number', key: 'busNumber' },
        { label: 'Bus Stop', accessor: (r) => r.busStopId?.name || '' },
        { label: 'Status', key: 'attendanceStatus' },
        { label: 'Marked At', accessor: (r) => new Date(r.markedAt).toLocaleString('en-IN') },
      ],
      records
    );

    const filename = `vcet-${DEFAULT_BUS_NUMBER}-attendance-${getTodayDateString()}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  } catch (error) {
    next(error);
  }
};

const exportStudentsCsv = async (req, res, next) => {
  try {
    const students = await Student.find({ busNumber: DEFAULT_BUS_NUMBER })
      .select('-password')
      .populate('assignedBusStop', 'name sequence')
      .sort({ registerNumber: 1 })
      .lean();

    const csv = buildCsv(
      [
        { label: 'Register Number', key: 'registerNumber' },
        { label: 'Name', key: 'name' },
        { label: 'Department', key: 'department' },
        { label: 'Year', key: 'year' },
        { label: 'Phone', key: 'phone' },
        { label: 'Parent Contact', key: 'parentContact' },
        { label: 'Email', key: 'email' },
        { label: 'Bus Number', key: 'busNumber' },
        { label: 'Assigned Bus Stop', accessor: (s) => s.assignedBusStop?.name || '' },
        { label: 'Status', accessor: (s) => (s.isActive ? 'Active' : 'Inactive') },
        { label: 'Address', key: 'address' },
      ],
      students
    );

    const filename = `vcet-${DEFAULT_BUS_NUMBER}-students-${getTodayDateString()}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  } catch (error) {
    next(error);
  }
};

const exportJsonBackup = async (req, res, next) => {
  try {
    const [bus, busStops, students, attendance, requests, settings] = await Promise.all([
      Bus.find({ busNumber: DEFAULT_BUS_NUMBER }).lean(),
      BusStop.find({ busNumber: DEFAULT_BUS_NUMBER }).sort({ sequence: 1 }).lean(),
      Student.find({ busNumber: DEFAULT_BUS_NUMBER }).select('-password').lean(),
      Attendance.find({ busNumber: DEFAULT_BUS_NUMBER }).lean(),
      Request.find({ busNumber: DEFAULT_BUS_NUMBER }).lean(),
      Settings.findOne({ key: 'global' }).lean(),
    ]);

    const backup = {
      exportedAt: new Date().toISOString(),
      college: 'VCET College',
      busNumber: DEFAULT_BUS_NUMBER,
      note: 'Password hashes are excluded from JSON backups for security.',
      collections: {
        bus,
        busStops,
        students,
        attendance,
        requests,
        settings,
      },
    };

    const filename = `vcet-${DEFAULT_BUS_NUMBER}-backup-${getTodayDateString()}.json`;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(JSON.stringify(backup, null, 2));
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getDashboard,
  getAdminProfile,
  updateAdminProfile,
  getReports,
  exportAttendanceCsv,
  exportStudentsCsv,
  exportJsonBackup,
};
