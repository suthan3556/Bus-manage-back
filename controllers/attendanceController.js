const Attendance = require('../models/Attendance');
const Student = require('../models/Student');
const BusStop = require('../models/BusStop');
const { markStudentAttendance } = require('../services/attendanceService');
const { getTodayDateString, isValidDateString } = require('../utils/dateUtils');
const { isValidObjectId } = require('../middleware/validateMiddleware');
const { DEFAULT_BUS_NUMBER } = require('../config/constants');

/**
 * Student endpoint: Mark own attendance.
 * Always derives student identity strictly from JWT req.user._id.
 */
const submitAttendance = async (req, res, next) => {
  try {
    // Explicitly prevent any attempt to pass another student's identity
    if (req.body.studentId && String(req.body.studentId) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You can only mark your own attendance.',
      });
    }
    if (
      req.body.registerNumber &&
      String(req.body.registerNumber).toUpperCase().trim() !== req.user.registerNumber
    ) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You cannot submit attendance for another register number.',
      });
    }

    const record = await markStudentAttendance({
      studentId: req.user._id,
    });

    res.status(201).json({
      success: true,
      message: 'Attendance marked successfully!',
      data: record,
    });
  } catch (error) {
    if (error.meta) {
      return res.status(error.statusCode || 400).json({
        success: false,
        message: error.message,
        ...error.meta,
      });
    }
    next(error);
  }
};

/**
 * Student endpoint: Own attendance history
 */
const getMyAttendanceHistory = async (req, res, next) => {
  try {
    const filter = { studentId: req.user._id };
    if (req.query.month && /^\d{4}-\d{2}$/.test(req.query.month)) {
      filter.attendanceDate = { $regex: `^${req.query.month}-` };
    }

    const [records, busDistinctDays, totalPresentDays] = await Promise.all([
      Attendance.find(filter)
        .populate('busStopId', 'name sequence')
        .sort({ attendanceDate: -1, markedAt: -1 })
        .lean(),
      Attendance.distinct('attendanceDate', { busNumber: req.user.busNumber }),
      Attendance.countDocuments({ studentId: req.user._id }),
    ]);

    const totalOperationalDays = Math.max(busDistinctDays.length, totalPresentDays);
    const attendancePercentage =
      totalOperationalDays > 0
        ? Math.round((totalPresentDays / totalOperationalDays) * 1000) / 10
        : 0;

    res.json({
      success: true,
      data: {
        records,
        summary: {
          totalPresentDays,
          totalOperationalDays,
          attendancePercentage,
          filteredCount: records.length,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Admin endpoint: Monitor attendance by date, stop, status, search
 */
const monitorAttendance = async (req, res, next) => {
  try {
    const date = req.query.date && isValidDateString(req.query.date)
      ? req.query.date
      : getTodayDateString();
    const { busStopId, status, search } = req.query;

    const studentFilter = { busNumber: DEFAULT_BUS_NUMBER, isActive: true };
    if (busStopId && busStopId !== 'All' && isValidObjectId(busStopId)) {
      studentFilter.assignedBusStop = busStopId;
    }

    const [students, attendanceRecords, stops] = await Promise.all([
      Student.find(studentFilter)
        .select('-password')
        .populate('assignedBusStop', 'name sequence')
        .sort({ registerNumber: 1 })
        .lean(),
      Attendance.find({ busNumber: DEFAULT_BUS_NUMBER, attendanceDate: date })
        .populate('busStopId', 'name sequence')
        .lean(),
      BusStop.find({ busNumber: DEFAULT_BUS_NUMBER }).sort({ sequence: 1 }).lean(),
    ]);

    const attendanceByStudent = new Map(
      attendanceRecords.map((a) => [String(a.studentId), a])
    );

    let rows = students.map((student) => {
      const record = attendanceByStudent.get(String(student._id)) || null;
      return {
        studentId: student._id,
        registerNumber: student.registerNumber,
        name: student.name,
        department: student.department,
        year: student.year,
        phone: student.phone,
        busNumber: student.busNumber,
        assignedBusStop: student.assignedBusStop,
        attendanceStatus: record ? 'Present' : 'Not Marked',
        markedAt: record ? record.markedAt : null,
        attendanceId: record ? record._id : null,
        stopAtMarking: record ? record.busStopId : null,
      };
    });

    const totalForScope = rows.length;
    const presentForScope = rows.filter((r) => r.attendanceStatus === 'Present').length;
    const notMarkedForScope = totalForScope - presentForScope;
    const percentageForScope =
      totalForScope > 0 ? Math.round((presentForScope / totalForScope) * 1000) / 10 : 0;

    if (status === 'Present' || status === 'Not Marked') {
      rows = rows.filter((r) => r.attendanceStatus === status);
    }

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      rows = rows.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.registerNumber.toLowerCase().includes(q) ||
          r.department.toLowerCase().includes(q)
      );
    }

    // Stop-wise breakdown across the whole bus for that date
    const allActiveStudents = await Student.find({
      busNumber: DEFAULT_BUS_NUMBER,
      isActive: true,
    })
      .select('assignedBusStop')
      .lean();
    const stopStudentCounts = new Map();
    for (const s of allActiveStudents) {
      const key = String(s.assignedBusStop);
      stopStudentCounts.set(key, (stopStudentCounts.get(key) || 0) + 1);
    }
    const stopPresentCounts = new Map();
    for (const a of attendanceRecords) {
      const key = String(a.busStopId?._id || a.busStopId);
      stopPresentCounts.set(key, (stopPresentCounts.get(key) || 0) + 1);
    }
    const stopBreakdown = stops.map((stop) => {
      const key = String(stop._id);
      const total = stopStudentCounts.get(key) || 0;
      const present = stopPresentCounts.get(key) || 0;
      return {
        _id: stop._id,
        name: stop.name,
        sequence: stop.sequence,
        totalStudents: total,
        presentCount: present,
        notMarkedCount: Math.max(total - present, 0),
        percentage: total > 0 ? Math.round((present / total) * 1000) / 10 : 0,
      };
    });

    res.json({
      success: true,
      data: {
        date,
        busNumber: DEFAULT_BUS_NUMBER,
        summary: {
          totalStudents: totalForScope,
          presentCount: presentForScope,
          notMarkedCount: notMarkedForScope,
          attendancePercentage: percentageForScope,
        },
        stopBreakdown,
        records: rows,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Admin endpoint: Attendance dates overview (date-wise log)
 */
const getDateWiseSummary = async (req, res, next) => {
  try {
    const activeStudents = await Student.countDocuments({
      busNumber: DEFAULT_BUS_NUMBER,
      isActive: true,
    });
    const agg = await Attendance.aggregate([
      { $match: { busNumber: DEFAULT_BUS_NUMBER } },
      {
        $group: {
          _id: '$attendanceDate',
          presentCount: { $sum: 1 },
        },
      },
      { $sort: { _id: -1 } },
      { $limit: 30 },
    ]);

    const data = agg.map((item) => ({
      date: item._id,
      presentCount: item.presentCount,
      notMarkedCount: Math.max(activeStudents - item.presentCount, 0),
      totalStudents: activeStudents,
      percentage:
        activeStudents > 0
          ? Math.round((item.presentCount / activeStudents) * 1000) / 10
          : 0,
    }));

    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  submitAttendance,
  getMyAttendanceHistory,
  monitorAttendance,
  getDateWiseSummary,
};
